import "server-only";

import { randomUUID } from "node:crypto";
import { mutateLocalDb, readLocalDb } from "@/lib/db/local";
import { AppError } from "@/lib/errors";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { useSupabaseBackend } from "@/lib/env";
import type { DatabaseShape } from "@/lib/seed";
import type { AiOrderDraft } from "@/lib/schemas/ai-order";
import type {
  AuditLog,
  ChatMessage,
  ChatSession,
  Customer,
  DailyRevenuePoint,
  DashboardStats,
  Order,
  OrderFilters,
  OrderStatus,
  PaginatedResult,
  Payment,
  PaymentMethod,
  PaymentStatus,
  Service,
  TrackingResult,
} from "@/lib/types";
import type {
  OrderListQuery,
  ServiceInput,
  ServiceUpdateInput,
  UpdateOrderInput,
} from "@/lib/schemas";
import {
  NEXT_STATUS,
  ORDER_STATUS_LABEL,
  formatShortDateTimeId,
  normalizePhoneNumber,
  toWibDateKey,
} from "@/lib/utils";
import { ORDER_STATUSES, TRACKING_STEPS } from "@/lib/types";
import {
  notifyOrderUpdated,
  notifyPaymentReceived,
} from "@/lib/services/order-notifications";

export interface CustomerWithStats extends Customer {
  order_count: number;
  total_spent: number;
  last_order_at: string | null;
}

export interface PaymentWithOrder extends Payment {
  order?: Order;
}

export interface Actor {
  id: string | null;
  name: string;
}

const supabaseEnabled = () => useSupabaseBackend();

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function byNewest<T extends { created_at?: string | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}

function hydrateOrder(db: DatabaseShape, order: Order): Order {
  const customer = db.customers.find((c) => c.id === order.customer_id);
  const service = db.services.find((s) => s.id === order.service_id);
  return {
    ...order,
    customer,
    service,
    payments: byNewest(db.payments.filter((p) => p.order_id === order.id)),
    audit_logs: byNewest(db.audit_logs.filter((log) => log.order_id === order.id)),
  };
}

function normalizeJoinedOrder(raw: Order): Order {
  return {
    ...raw,
    customer: raw.customer ?? undefined,
    service: raw.service ?? undefined,
    payments: raw.payments ? byNewest(raw.payments) : [],
    audit_logs: raw.audit_logs
      ? [...raw.audit_logs].sort((a, b) => b.created_at.localeCompare(a.created_at))
      : [],
  };
}

function filterOrdersList(orders: Order[], filters: OrderListQuery): Order[] {
  const search = filters.search.trim().toLowerCase();
  return orders.filter((order) => {
    if (filters.status !== "all" && order.order_status !== filters.status) return false;
    if (filters.payment !== "all" && order.payment_method !== filters.payment) return false;
    if (filters.paymentStatus !== "all" && order.payment_status !== filters.paymentStatus) return false;
    if (!search) return true;
    const haystack = [
      order.order_code,
      order.customer?.name ?? "",
      order.customer?.phone_number ?? "",
      order.service?.name ?? "",
      order.pickup_address,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(search);
  });
}

function wibMonthKey(value: Date | string): string {
  return toWibDateKey(value).slice(0, 7);
}

function previousMonthKey(key: string): string {
  const [year, month] = key.split("-").map(Number);
  const prev = new Date(Date.UTC(year, month - 2, 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`;
}

function percentChange(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function createEmptyStatusCounts(): Record<OrderStatus, number> {
  return ORDER_STATUSES.reduce(
    (acc, status) => {
      acc[status] = 0;
      return acc;
    },
    {} as Record<OrderStatus, number>,
  );
}

function computeDashboardStats(allOrders: Order[], activeChatSessions: number): DashboardStats {
  const now = new Date();
  const todayKey = toWibDateKey(now);
  const yesterdayKey = toWibDateKey(new Date(now.getTime() - 86_400_000));
  const monthKey = wibMonthKey(now);
  const lastMonthKey = previousMonthKey(monthKey);

  const isPaid = (o: Order) => o.payment_status === "paid" && o.order_status !== "cancelled";
  const paidOrders = allOrders.filter(isPaid);
  const monthOrders = allOrders.filter((o) => wibMonthKey(o.created_at) === monthKey);
  const monthPaid = paidOrders.filter((o) => wibMonthKey(o.created_at) === monthKey);
  const lastMonthPaid = paidOrders.filter((o) => wibMonthKey(o.created_at) === lastMonthKey);

  const sum = (items: Order[]) => items.reduce((total, order) => total + order.total_amount, 0);

  const todayAll = allOrders.filter((o) => toWibDateKey(o.created_at) === todayKey);
  const yesterdayAll = allOrders.filter((o) => toWibDateKey(o.created_at) === yesterdayKey);
  const todayPaid = paidOrders.filter((o) => toWibDateKey(o.created_at) === todayKey);
  const yesterdayPaid = paidOrders.filter((o) => toWibDateKey(o.created_at) === yesterdayKey);

  const qrisToday = sum(todayPaid.filter((o) => o.payment_method === "QRIS"));
  const codToday = sum(todayPaid.filter((o) => o.payment_method === "COD"));
  const qrisYesterday = sum(yesterdayPaid.filter((o) => o.payment_method === "QRIS"));
  const codYesterday = sum(yesterdayPaid.filter((o) => o.payment_method === "COD"));

  const monthUnpaidOrders = monthOrders.filter(
    (o) => o.payment_status === "unpaid" && o.order_status !== "cancelled",
  );
  const unpaidOrders = allOrders.filter(
    (o) => o.payment_status === "unpaid" && o.order_status !== "cancelled",
  );

  const statusCounts = createEmptyStatusCounts();
  for (const order of allOrders) statusCounts[order.order_status] += 1;

  const revenueLast7Days: DailyRevenuePoint[] = [];
  const weekdayFormatter = new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "Asia/Jakarta" });
  for (let offset = -6; offset <= 0; offset += 1) {
    const date = new Date(now.getTime() + offset * 86_400_000);
    const key = toWibDateKey(date);
    const dayOrders = allOrders.filter((o) => toWibDateKey(o.created_at) === key && o.order_status !== "cancelled");
    const dayPaid = dayOrders.filter((o) => o.payment_status === "paid");
    const qris = sum(dayPaid.filter((o) => o.payment_method === "QRIS"));
    const cod = sum(dayPaid.filter((o) => o.payment_method === "COD"));
    revenueLast7Days.push({
      date: key,
      label: weekdayFormatter.format(date).replace(".", ""),
      qris,
      cod,
      total: qris + cod,
      orders: dayOrders.length,
    });
  }

  const monthRevenue = sum(monthPaid);
  const waitingPickup = allOrders.filter(
    (o) => o.order_status === "pending_confirmation" || o.order_status === "pickup_scheduled",
  ).length;

  const pickupDone = monthOrders.filter(
    (o) => o.order_status !== "cancelled" && o.order_status !== "pending_confirmation",
  ).length;
  const pickupTarget = Math.max(50, monthOrders.length + 12);

  return {
    monthRevenue,
    monthRevenueChange: percentChange(monthRevenue, sum(lastMonthPaid)),
    monthOrders: monthOrders.length,
    todayOrders: todayAll.length,
    todayOrdersChange: percentChange(todayAll.length, yesterdayAll.length),
    waitingPickup,
    couriersOnDuty: 5,
    qrisToday,
    qrisTodayChange: percentChange(qrisToday, qrisYesterday),
    codToday,
    codTodayChange: percentChange(codToday, codYesterday),
    unpaidCount: unpaidOrders.length,
    unpaidAmount: sum(unpaidOrders),
    monthQris: sum(monthPaid.filter((o) => o.payment_method === "QRIS")),
    monthCod: sum(monthPaid.filter((o) => o.payment_method === "COD")),
    monthUnpaid: sum(monthUnpaidOrders),
    activeChatSessions,
    pickupDone,
    pickupTarget,
    revenueLast7Days,
    statusCounts,
    recentOrders: byNewest(allOrders).slice(0, 5),
  };
}

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------

export async function getServices(options: { activeOnly?: boolean } = {}): Promise<Service[]> {
  const activeOnly = options.activeOnly ?? false;

  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    let query = supabase.from("services").select("*").order("price_per_unit", { ascending: true });
    if (activeOnly) query = query.eq("is_active", true);
    const { data, error } = await query;
    if (error) throw new AppError("Gagal memuat layanan", { code: "db_error" });
    return (data ?? []) as Service[];
  }

  const db = await readLocalDb();
  const services = db.services.filter((service) => !activeOnly || service.is_active);
  return [...services].sort((a, b) => {
    if (a.category === b.category) return a.price_per_unit - b.price_per_unit;
    const order = { kiloan: 0, ekspres: 1, satuan: 2 } as const;
    return order[a.category] - order[b.category];
  });
}

export async function getServiceById(id: string): Promise<Service | null> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data } = await supabase.from("services").select("*").eq("id", id).maybeSingle();
    return (data as Service | null) ?? null;
  }
  const db = await readLocalDb();
  return db.services.find((service) => service.id === id) ?? null;
}

export async function createService(input: ServiceInput): Promise<Service> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.from("services").insert(input).select("*").single();
    if (error) throw new AppError("Gagal menambah layanan", { code: "db_error" });
    return data as Service;
  }

  return mutateLocalDb((db) => {
    const duplicate = db.services.some(
      (service) => service.name.toLowerCase() === input.name.toLowerCase(),
    );
    if (duplicate) {
      throw new AppError("Nama layanan sudah ada. Gunakan nama lain.", {
        code: "conflict",
        status: 409,
      });
    }
    const service: Service = {
      id: randomUUID(),
      ...input,
      created_at: new Date().toISOString(),
    };
    db.services.push(service);
    return service;
  });
}

export async function updateService(id: string, input: ServiceUpdateInput): Promise<Service> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("services")
      .update(input)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new AppError("Gagal memperbarui layanan", { code: "db_error" });
    if (!data) throw new AppError("Layanan tidak ditemukan", { code: "not_found", status: 404 });
    return data as Service;
  }

  return mutateLocalDb((db) => {
    const service = db.services.find((item) => item.id === id);
    if (!service) throw new AppError("Layanan tidak ditemukan", { code: "not_found", status: 404 });
    if (input.name) {
      const duplicate = db.services.some(
        (item) => item.id !== id && item.name.toLowerCase() === input.name!.toLowerCase(),
      );
      if (duplicate) {
        throw new AppError("Nama layanan sudah ada. Gunakan nama lain.", {
          code: "conflict",
          status: 409,
        });
      }
    }
    Object.assign(service, input);
    return service;
  });
}

export async function deleteService(id: string): Promise<void> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { count, error: countError } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("service_id", id);
    if (countError) throw new AppError("Gagal memeriksa layanan", { code: "db_error" });
    if ((count ?? 0) > 0) {
      throw new AppError("Layanan sudah dipakai pesanan. Nonaktifkan saja agar riwayat tetap utuh.", {
        code: "conflict",
        status: 409,
      });
    }
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) throw new AppError("Gagal menghapus layanan", { code: "db_error" });
    return;
  }

  await mutateLocalDb((db) => {
    const service = db.services.find((item) => item.id === id);
    if (!service) throw new AppError("Layanan tidak ditemukan", { code: "not_found", status: 404 });
    if (db.orders.some((order) => order.service_id === id)) {
      throw new AppError("Layanan sudah dipakai pesanan. Nonaktifkan saja agar riwayat tetap utuh.", {
        code: "conflict",
        status: 409,
      });
    }
    db.services = db.services.filter((item) => item.id !== id);
  });
}

/** Restricts PostgREST filter input to characters that cannot alter filter syntax. */
function sanitizeSearchTerm(value: string): string {
  return value
    .replace(/[^a-zA-Z0-9 @._-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export async function getOrders(filters: OrderListQuery): Promise<PaginatedResult<Order>> {
  const page = Math.max(1, filters.page);
  const pageSize = filters.pageSize;

  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    let matchingCustomerIds: string[] = [];
    const search = sanitizeSearchTerm(filters.search);

    if (search) {
      const { data: customers } = await supabase
        .from("customers")
        .select("id")
        .or(`name.ilike.%${search}%,phone_number.ilike.%${search}%`)
        .limit(100);
      matchingCustomerIds = ((customers ?? []) as { id: string }[]).map((c) => c.id);
    }

    let query = supabase
      .from("orders")
      .select(
        "*, customer:customers(*), service:services(*), payments(*), audit_logs(*)",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);

    if (filters.status !== "all") query = query.eq("order_status", filters.status);
    if (filters.payment !== "all") query = query.eq("payment_method", filters.payment);
    if (filters.paymentStatus !== "all") query = query.eq("payment_status", filters.paymentStatus);
    if (search) {
      if (matchingCustomerIds.length > 0) {
        query = query.or(`order_code.ilike.%${search}%,customer_id.in.(${matchingCustomerIds.join(",")})`);
      } else {
        query = query.ilike("order_code", `%${search}%`);
      }
    }

    const { data, error, count } = await query;
    if (error) throw new AppError("Gagal memuat pesanan", { code: "db_error" });
    const total = count ?? 0;
    return {
      items: ((data ?? []) as Order[]).map(normalizeJoinedOrder),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  const db = await readLocalDb();
  const hydrated = byNewest(db.orders).map((order) => hydrateOrder(db, order));
  const filtered = filterOrdersList(hydrated, filters);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function getOrderById(id: string): Promise<Order | null> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data } = await supabase
      .from("orders")
      .select("*, customer:customers(*), service:services(*), payments(*), audit_logs(*)")
      .eq("id", id)
      .maybeSingle();
    return data ? normalizeJoinedOrder(data as Order) : null;
  }
  const db = await readLocalDb();
  const order = db.orders.find((item) => item.id === id);
  return order ? hydrateOrder(db, order) : null;
}

export async function getOrderByCode(code: string): Promise<Order | null> {
  const normalized = code.trim().toUpperCase();
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data } = await supabase
      .from("orders")
      .select("*, customer:customers(*), service:services(*), payments(*), audit_logs(*)")
      .eq("order_code", normalized)
      .maybeSingle();
    return data ? normalizeJoinedOrder(data as Order) : null;
  }
  const db = await readLocalDb();
  const order = db.orders.find((item) => item.order_code === normalized);
  return order ? hydrateOrder(db, order) : null;
}

export async function trackOrder(code: string): Promise<TrackingResult | null> {
  const order = await getOrderByCode(code);
  if (!order) return null;

  const statusLogs = order.audit_logs ?? [];
  const currentIndex = TRACKING_STEPS.indexOf(order.order_status);
  const isCancelled = order.order_status === "cancelled";

  const steps = TRACKING_STEPS.map((status, index) => {
    const log = statusLogs.find((entry) => entry.new_value === status && entry.old_value !== null);
    const createdLog = statusLogs.find((entry) => entry.old_value === null);
    return {
      status,
      label: ORDER_STATUS_LABEL[status],
      reached: isCancelled ? index === 0 : currentIndex >= index,
      at: index === 0 ? (createdLog?.created_at ?? order.created_at) : (log?.created_at ?? null),
    };
  });

  return {
    order_code: order.order_code,
    order_status: order.order_status,
    payment_method: order.payment_method,
    payment_status: order.payment_status,
    service_name: order.service?.name ?? "Layanan NeatWash",
    unit: order.service?.unit ?? "kg",
    estimated_qty: order.estimated_qty,
    actual_qty: order.actual_qty,
    total_amount: order.total_amount,
    pickup_schedule: order.pickup_schedule,
    created_at: order.created_at,
    steps,
  };
}

function makeOrderCode(date: Date, existingCodes: string[]): string {
  const key = toWibDateKey(date).slice(0, 7).replace("-", "");
  const prefix = `LND-${key}-`;
  const maxSequence = existingCodes
    .filter((code) => code.startsWith(prefix))
    .reduce((max, code) => Math.max(max, Number.parseInt(code.slice(prefix.length), 10) || 0), 0);
  return `${prefix}${String(maxSequence + 1).padStart(3, "0")}`;
}

export async function createOrderFromAi(
  draft: AiOrderDraft,
  actor: Actor = { id: "ai-whatsapp-bot", name: "AI WhatsApp Bot" },
): Promise<Order> {
  const phone = normalizePhoneNumber(draft.no_hp);

  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data: service, error: serviceError } = await supabase
      .from("services")
      .select("*")
      .eq("id", draft.service_id)
      .eq("is_active", true)
      .maybeSingle();
    if (serviceError || !service) {
      throw new AppError("Layanan yang dipilih tidak tersedia.", { code: "invalid_service", status: 400 });
    }
    const typedService = service as Service;

    const { data: customer, error: customerError } = await supabase
      .from("customers")
      .upsert(
        { name: draft.nama, phone_number: phone, address: draft.alamat },
        { onConflict: "phone_number" },
      )
      .select("*")
      .single();
    if (customerError || !customer) {
      throw new AppError("Gagal menyimpan data pelanggan", { code: "db_error" });
    }
    const typedCustomer = customer as Customer;

    const now = new Date();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const key = toWibDateKey(now).slice(0, 7).replace("-", "");
      const { data: latest } = await supabase
        .from("orders")
        .select("order_code")
        .like("order_code", `LND-${key}-%`)
        .order("order_code", { ascending: false })
        .limit(1);
      const latestCode = (latest as { order_code: string }[] | null)?.[0]?.order_code ?? "";
      const orderCode = makeOrderCode(now, latestCode ? [latestCode] : []);
      const total = Math.round(draft.estimated_qty * typedService.price_per_unit);
      const { data: inserted, error: insertError } = await supabase
        .from("orders")
        .insert({
          order_code: orderCode,
          customer_id: typedCustomer.id,
          service_id: typedService.id,
          pickup_address: draft.alamat,
          pickup_schedule: draft.pickup_schedule,
          estimated_qty: draft.estimated_qty,
          total_amount: total,
          payment_method: draft.payment_method,
          payment_status: "unpaid",
          order_status: "pending_confirmation",
          notes: draft.notes || null,
        })
        .select("*")
        .single();
      if (insertError) {
        if (insertError.code === "23505") continue;
        throw new AppError("Gagal menyimpan pesanan", { code: "db_error" });
      }
      const order = inserted as Order;
      await supabase.from("audit_logs").insert({
        order_id: order.id,
        actor_id: actor.id,
        action: "Pesanan dibuat dari percakapan WhatsApp",
        old_value: null,
        new_value: "pending_confirmation",
      });
      return (await getOrderById(order.id)) ?? order;
    }
    throw new AppError("Gagal membuat kode pesanan unik", { code: "db_error" });
  }

  return mutateLocalDb((db) => {
    const service = db.services.find((item) => item.id === draft.service_id && item.is_active);
    if (!service) {
      throw new AppError("Layanan yang dipilih tidak tersedia.", { code: "invalid_service", status: 400 });
    }
    const now = new Date();
    let customer = db.customers.find((item) => item.phone_number === phone);
    if (customer) {
      customer.name = draft.nama;
      customer.address = draft.alamat;
    } else {
      customer = {
        id: randomUUID(),
        name: draft.nama,
        phone_number: phone,
        address: draft.alamat,
        created_at: now.toISOString(),
      };
      db.customers.push(customer);
    }

    const orderCode = makeOrderCode(
      now,
      db.orders.map((item) => item.order_code),
    );
    const order: Order = {
      id: randomUUID(),
      order_code: orderCode,
      customer_id: customer.id,
      service_id: service.id,
      pickup_address: draft.alamat,
      pickup_schedule: draft.pickup_schedule,
      estimated_qty: draft.estimated_qty,
      actual_qty: null,
      total_amount: Math.round(draft.estimated_qty * service.price_per_unit),
      payment_method: draft.payment_method,
      payment_status: "unpaid",
      order_status: "pending_confirmation",
      notes: draft.notes || null,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };
    db.orders.push(order);
    db.audit_logs.push({
      id: randomUUID(),
      order_id: order.id,
      actor_id: actor.id,
      actor_name: actor.name,
      action: "Pesanan dibuat dari percakapan WhatsApp",
      old_value: null,
      new_value: "pending_confirmation",
      created_at: now.toISOString(),
    });
    return hydrateOrder(db, order);
  });
}

export async function updateOrder(
  id: string,
  input: UpdateOrderInput,
  actor: Actor,
): Promise<Order> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const existing = await getOrderById(id);
    if (!existing) throw new AppError("Pesanan tidak ditemukan", { code: "not_found", status: 404 });
    const service = existing.service;
    if (!service) throw new AppError("Layanan pesanan tidak ditemukan", { code: "db_error" });
    if (input.actual_qty !== undefined && input.actual_qty !== existing.actual_qty) {
      if (existing.payment_status === "paid") {
        throw new AppError("Berat/jumlah tidak dapat diubah karena pesanan sudah lunas.", {
          code: "order_paid",
          status: 409,
        });
      }
      // An issued QRIS bill has a fixed amount; changing the weight now would
      // make the bill and the order total diverge. Require a fresh bill instead.
      if ((existing.payments ?? []).some((payment) => payment.provider === "midtrans" && payment.status === "unpaid" && payment.reference_id)) {
        throw new AppError(
          "Berat/jumlah tidak dapat diubah selama masih ada tagihan QRIS aktif. Tunggu tagihan kedaluwarsa atau buat ulang tagihan.",
          { code: "payment_pending", status: 409 },
        );
      }
    }

    const previousStatus = existing.order_status;
    const statusChanged = Boolean(input.order_status && input.order_status !== existing.order_status);
    const weightChanged = input.actual_qty !== undefined && input.actual_qty !== existing.actual_qty;

    const updates: Partial<Order> = { updated_at: new Date().toISOString() };
    const logs: { action: string; old_value: string | null; new_value: string | null }[] = [];

    if (weightChanged && input.actual_qty !== undefined) {
      const newTotal = Math.round(input.actual_qty * service.price_per_unit);
      updates.actual_qty = input.actual_qty;
      updates.total_amount = newTotal;
      logs.push({
        action: "Berat / jumlah aktual diperbarui",
        old_value: `${existing.actual_qty ?? existing.estimated_qty} ${service.unit} · Rp${existing.total_amount}`,
        new_value: `${input.actual_qty} ${service.unit} · Rp${newTotal}`,
      });
    }

    if (statusChanged && input.order_status) {
      updates.order_status = input.order_status;
      logs.push({
        action: "Status pesanan diperbarui",
        old_value: existing.order_status,
        new_value: input.order_status,
      });
    }

    if (input.courier_name) {
      logs.push({
        action: "Kurir ditugaskan",
        old_value: null,
        new_value: input.courier_name,
      });
    }
    if (input.note) {
      logs.push({ action: "Catatan admin", old_value: null, new_value: input.note });
    }

    const { error } = await supabase.from("orders").update(updates).eq("id", id);
    if (error) throw new AppError("Gagal memperbarui pesanan", { code: "db_error" });

    if (logs.length > 0) {
      await supabase.from("audit_logs").insert(
        logs.map((log) => ({
          order_id: id,
          actor_id: actor.id,
          action: log.action,
          old_value: log.old_value,
          new_value: log.new_value,
        })),
      );
    }
    const updated = (await getOrderById(id)) as Order;
    if (statusChanged || weightChanged) {
      await notifyOrderUpdated(updated, { previousStatus, weightChanged });
    }
    return updated;
  }

  let previousStatus: OrderStatus = "pending_confirmation";
  let statusChanged = false;
  let weightChanged = false;
  const updated = await mutateLocalDb((db) => {
    const order = db.orders.find((item) => item.id === id);
    if (!order) throw new AppError("Pesanan tidak ditemukan", { code: "not_found", status: 404 });
    const service = db.services.find((item) => item.id === order.service_id);
    if (!service) throw new AppError("Layanan pesanan tidak ditemukan", { code: "db_error" });
    if (input.actual_qty !== undefined && input.actual_qty !== order.actual_qty) {
      if (order.payment_status === "paid") {
        throw new AppError("Berat/jumlah tidak dapat diubah karena pesanan sudah lunas.", {
          code: "order_paid",
          status: 409,
        });
      }
      if (
        db.payments.some(
          (payment) =>
            payment.order_id === order.id &&
            payment.provider === "midtrans" &&
            payment.status === "unpaid" &&
            payment.reference_id,
        )
      ) {
        throw new AppError(
          "Berat/jumlah tidak dapat diubah selama masih ada tagihan QRIS aktif. Tunggu tagihan kedaluwarsa atau buat ulang tagihan.",
          { code: "payment_pending", status: 409 },
        );
      }
    }

    previousStatus = order.order_status;
    const now = new Date().toISOString();
    const addLog = (action: string, oldValue: string | null, newValue: string | null) => {
      db.audit_logs.push({
        id: randomUUID(),
        order_id: order.id,
        actor_id: actor.id,
        actor_name: actor.name,
        action,
        old_value: oldValue,
        new_value: newValue,
        created_at: now,
      });
    };

    if (input.actual_qty !== undefined && input.actual_qty !== order.actual_qty) {
      const oldQty = order.actual_qty ?? order.estimated_qty;
      const oldTotal = order.total_amount;
      const newTotal = Math.round(input.actual_qty * service.price_per_unit);
      order.actual_qty = input.actual_qty;
      order.total_amount = newTotal;
      weightChanged = true;
      addLog(
        "Berat / jumlah aktual diperbarui",
        `${oldQty} ${service.unit} · Rp${oldTotal}`,
        `${input.actual_qty} ${service.unit} · Rp${newTotal}`,
      );
    }

    if (input.order_status && input.order_status !== order.order_status) {
      const oldStatus = order.order_status;
      order.order_status = input.order_status;
      statusChanged = true;
      addLog("Status pesanan diperbarui", oldStatus, input.order_status);
    }

    if (input.courier_name) addLog("Kurir ditugaskan", null, input.courier_name);
    if (input.note) addLog("Catatan admin", null, input.note);

    order.updated_at = now;
    return hydrateOrder(db, order);
  });
  if (statusChanged || weightChanged) {
    await notifyOrderUpdated(updated, { previousStatus, weightChanged });
  }
  return updated;
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export async function markCodPaid(orderId: string, actor: Actor): Promise<Order> {
  if (supabaseEnabled()) {
    const existing = await getOrderById(orderId);
    if (!existing) throw new AppError("Pesanan tidak ditemukan", { code: "not_found", status: 404 });
    if (existing.payment_method !== "COD") {
      throw new AppError("Pesanan ini bukan metode pembayaran COD", { code: "invalid_method", status: 400 });
    }
    if (existing.payment_status === "paid") return existing;

    const supabase = createSupabaseAdminClient();
    const now = new Date().toISOString();
    const { data: marked, error } = await supabase
      .from("orders")
      .update({ payment_status: "paid", updated_at: now })
      .eq("id", orderId)
      .neq("payment_status", "paid")
      .select("id");
    if (error) throw new AppError("Gagal menandai lunas", { code: "db_error" });
    if (!marked || marked.length === 0) {
      // Another request already marked this COD order paid; do not double-notify.
      return (await getOrderById(orderId)) as Order;
    }
    await supabase.from("payments").insert({
      order_id: orderId,
      provider: "manual_cod",
      reference_id: `COD-${existing.order_code}`,
      amount: existing.total_amount,
      status: "paid",
      paid_at: now,
    });
    await supabase.from("audit_logs").insert({
      order_id: orderId,
      actor_id: actor.id,
      action: "Pembayaran COD ditandai lunas",
      old_value: "unpaid",
      new_value: "paid",
    });
    const updated = (await getOrderById(orderId)) as Order;
    await notifyPaymentReceived(updated, { method: "COD", previousStatus: existing.order_status });
    return updated;
  }

  const result = await mutateLocalDb((db) => {
    const order = db.orders.find((item) => item.id === orderId);
    if (!order) throw new AppError("Pesanan tidak ditemukan", { code: "not_found", status: 404 });
    if (order.payment_method !== "COD") {
      throw new AppError("Pesanan ini bukan metode pembayaran COD", { code: "invalid_method", status: 400 });
    }
    if (order.payment_status === "paid") {
      return { order: hydrateOrder(db, order), changed: false, previousStatus: order.order_status };
    }

    const previousStatus = order.order_status;
    const now = new Date().toISOString();
    order.payment_status = "paid";
    order.updated_at = now;
    db.payments.push({
      id: randomUUID(),
      order_id: order.id,
      provider: "manual_cod",
      reference_id: `COD-${order.order_code}`,
      qris_url: null,
      amount: order.total_amount,
      status: "paid",
      paid_at: now,
      created_at: now,
    });
    db.audit_logs.push({
      id: randomUUID(),
      order_id: order.id,
      actor_id: actor.id,
      actor_name: actor.name,
      action: "Pembayaran COD ditandai lunas",
      old_value: "unpaid",
      new_value: "paid",
      created_at: now,
    });
    return { order: hydrateOrder(db, order), changed: true, previousStatus };
  });
  if (result.changed) {
    await notifyPaymentReceived(result.order, { method: "COD", previousStatus: result.previousStatus });
  }
  return result.order;
}

export interface PendingQrisInput {
  orderId: string;
  referenceId: string;
  qrString: string;
  qrisUrl: string | null;
  amount: number;
}

export async function savePendingQrisPayment(input: PendingQrisInput): Promise<Payment> {
  const now = new Date().toISOString();
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    // Keep previous references as "expired" instead of deleting them so a late
    // settlement notification can still be reconciled to the real payment.
    await supabase
      .from("payments")
      .update({ status: "expired" })
      .eq("order_id", input.orderId)
      .eq("provider", "midtrans")
      .eq("status", "unpaid");
    const { data, error } = await supabase
      .from("payments")
      .insert({
        order_id: input.orderId,
        provider: "midtrans",
        reference_id: input.referenceId,
        qris_url: input.qrisUrl,
        qr_string: input.qrString,
        amount: input.amount,
        status: "unpaid",
        paid_at: null,
      })
      .select("*")
      .single();
    if (error) throw new AppError("Gagal menyimpan pembayaran QRIS", { code: "db_error" });
    // A previous bill may have expired while the order sits at awaiting_payment,
    // so always restore unpaid for any non-paid order before issuing a new bill.
    await supabase
      .from("orders")
      .update({ payment_status: "unpaid", updated_at: now })
      .eq("id", input.orderId)
      .neq("payment_status", "paid");
    await supabase
      .from("orders")
      .update({ order_status: "awaiting_payment" })
      .eq("id", input.orderId)
      .in("order_status", ["weighed", "pending_confirmation", "pickup_scheduled", "picked_up"]);
    await supabase.from("audit_logs").insert({
      order_id: input.orderId,
      actor_id: null,
      action: "Tagihan QRIS dibuat",
      old_value: null,
      new_value: input.referenceId,
    });
    return data as Payment;
  }

  return mutateLocalDb((db) => {
    const order = db.orders.find((item) => item.id === input.orderId);
    if (!order) throw new AppError("Pesanan tidak ditemukan", { code: "not_found", status: 404 });

    for (const payment of db.payments) {
      if (
        payment.order_id === input.orderId &&
        payment.provider === "midtrans" &&
        payment.status === "unpaid"
      ) {
        payment.status = "expired";
      }
    }
    const payment: Payment = {
      id: randomUUID(),
      order_id: input.orderId,
      provider: "midtrans",
      reference_id: input.referenceId,
      qris_url: input.qrisUrl,
      qr_string: input.qrString,
      amount: input.amount,
      status: "unpaid",
      paid_at: null,
      created_at: now,
    };
    db.payments.push(payment);
    if (order.payment_status !== "paid") order.payment_status = "unpaid";
    if (["pending_confirmation", "pickup_scheduled", "picked_up", "weighed"].includes(order.order_status)) {
      order.order_status = "awaiting_payment";
    }
    order.updated_at = now;
    db.audit_logs.push({
      id: randomUUID(),
      order_id: order.id,
      actor_id: null,
      actor_name: "Sistem",
      action: "Tagihan QRIS dibuat",
      old_value: null,
      new_value: input.referenceId,
      created_at: now,
    });
    return payment;
  });
}

export async function markPaymentPaidByReference(
  referenceId: string,
  options: { actorName?: string; expectedAmount?: number } = {},
): Promise<{ order: Order; changed: boolean } | null> {
  const actorName = options.actorName ?? "Midtrans Webhook";
  const payableStatuses: OrderStatus[] = [
    "pending_confirmation",
    "pickup_scheduled",
    "picked_up",
    "weighed",
    "awaiting_payment",
  ];

  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data: payment } = await supabase
      .from("payments")
      .select("*, order:orders(*)")
      .eq("reference_id", referenceId)
      .maybeSingle();
    if (!payment) return null;
    const typedPayment = payment as Payment & { order?: Order };
    if (typedPayment.provider !== "midtrans") return null;
    if (
      options.expectedAmount !== undefined &&
      Math.round(options.expectedAmount) !== typedPayment.amount
    ) {
      throw new AppError("Nominal pembayaran tidak sesuai dengan tagihan.", {
        code: "amount_mismatch",
        status: 400,
      });
    }

    const now = new Date().toISOString();
    const { error: paymentError } = await supabase
      .from("payments")
      .update({ status: "paid", paid_at: typedPayment.paid_at ?? now })
      .eq("id", typedPayment.id);
    if (paymentError) throw new AppError("Gagal memperbarui pembayaran QRIS", { code: "db_error" });

    const previousStatus = typedPayment.order?.order_status ?? null;
    const nextStatus =
      previousStatus && payableStatuses.includes(previousStatus) ? "in_process" : undefined;
    // Conditional transition guarantees only one caller (webhook/sync/simulate)
    // records the payment and sends the WhatsApp notification.
    const { data: changedRows, error: orderError } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        updated_at: now,
        ...(nextStatus ? { order_status: nextStatus } : {}),
      })
      .eq("id", typedPayment.order_id)
      .neq("payment_status", "paid")
      .select("id");
    if (orderError) throw new AppError("Gagal memperbarui status pembayaran", { code: "db_error" });
    const changed = Boolean(changedRows && changedRows.length > 0);
    if (changed) {
      await supabase.from("audit_logs").insert({
        order_id: typedPayment.order_id,
        actor_id: null,
        action: "Pembayaran QRIS terverifikasi",
        old_value: "unpaid",
        new_value: "paid",
      });
    }
    const updated = await getOrderById(typedPayment.order_id);
    if (updated && changed) {
      await notifyPaymentReceived(updated, { method: "QRIS", previousStatus });
    }
    return updated ? { order: updated, changed } : null;
  }

  const result = await mutateLocalDb((db) => {
    const payment = db.payments.find((item) => item.reference_id === referenceId);
    if (!payment || payment.provider !== "midtrans") return null;
    if (
      options.expectedAmount !== undefined &&
      Math.round(options.expectedAmount) !== payment.amount
    ) {
      throw new AppError("Nominal pembayaran tidak sesuai dengan tagihan.", {
        code: "amount_mismatch",
        status: 400,
      });
    }

    const order = db.orders.find((item) => item.id === payment.order_id);
    if (!order) return null;

    const now = new Date().toISOString();
    const wasUnpaid = order.payment_status !== "paid";
    const previousStatus = order.order_status;
    payment.status = "paid";
    payment.paid_at = payment.paid_at ?? now;
    order.payment_status = "paid";

    if (wasUnpaid) {
      if (payableStatuses.includes(order.order_status)) {
        order.order_status = "in_process";
      }
      order.updated_at = now;
      db.audit_logs.push({
        id: randomUUID(),
        order_id: order.id,
        actor_id: null,
        actor_name: actorName,
        action: "Pembayaran QRIS terverifikasi",
        old_value: "unpaid",
        new_value: "paid",
        created_at: now,
      });
    }
    return { order: hydrateOrder(db, order), changed: wasUnpaid, previousStatus };
  });
  if (!result) return null;
  if (result.changed) {
    await notifyPaymentReceived(result.order, { method: "QRIS", previousStatus: result.previousStatus });
  }
  return { order: result.order, changed: result.changed };
}

export async function expirePaymentByReference(referenceId: string): Promise<Order | null> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data: payment } = await supabase
      .from("payments")
      .select("*")
      .eq("reference_id", referenceId)
      .maybeSingle();
    if (!payment) return null;
    const typed = payment as Payment;
    // Late/duplicate notifications must never downgrade a payment that is already paid.
    if (typed.status !== "unpaid") return getOrderById(typed.order_id);
    await supabase
      .from("payments")
      .update({ status: "expired" })
      .eq("id", typed.id)
      .eq("status", "unpaid");
    await supabase
      .from("orders")
      .update({ payment_status: "expired", updated_at: new Date().toISOString() })
      .eq("id", typed.order_id)
      .eq("payment_status", "unpaid");
    return getOrderById(typed.order_id);
  }

  return mutateLocalDb((db) => {
    const payment = db.payments.find((item) => item.reference_id === referenceId);
    if (!payment) return null;
    const order = db.orders.find((item) => item.id === payment.order_id);
    if (!order) return null;
    if (payment.status !== "unpaid") return hydrateOrder(db, order);
    payment.status = "expired";
    if (order.payment_status === "unpaid") order.payment_status = "expired";
    order.updated_at = new Date().toISOString();
    return hydrateOrder(db, order);
  });
}

export async function getPayments(): Promise<PaymentWithOrder[]> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("payments")
      .select("*, order:orders(*, customer:customers(*), service:services(*))")
      .order("created_at", { ascending: false });
    if (error) throw new AppError("Gagal memuat pembayaran", { code: "db_error" });
    return ((data ?? []) as PaymentWithOrder[]).map((payment) => ({
      ...payment,
      order: payment.order ? normalizeJoinedOrder(payment.order) : undefined,
    }));
  }
  const db = await readLocalDb();
  return byNewest(db.payments).map((payment) => {
    const order = db.orders.find((item) => item.id === payment.order_id);
    return { ...payment, order: order ? hydrateOrder(db, order) : undefined };
  });
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export async function getCustomersWithStats(): Promise<CustomerWithStats[]> {
  const stats = new Map<string, { count: number; spent: number; last: string | null }>();

  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const [{ data: customers, error }, { data: orders }] = await Promise.all([
      supabase.from("customers").select("*").order("created_at", { ascending: false }),
      supabase.from("orders").select("customer_id, total_amount, payment_status, order_status, created_at"),
    ]);
    if (error) throw new AppError("Gagal memuat pelanggan", { code: "db_error" });

    for (const order of (orders ?? []) as Pick<
      Order,
      "customer_id" | "total_amount" | "payment_status" | "order_status" | "created_at"
    >[]) {
      const current = stats.get(order.customer_id) ?? { count: 0, spent: 0, last: null };
      current.count += 1;
      if (order.payment_status === "paid" && order.order_status !== "cancelled") {
        current.spent += order.total_amount;
      }
      if (!current.last || order.created_at > current.last) current.last = order.created_at;
      stats.set(order.customer_id, current);
    }

    return ((customers ?? []) as Customer[]).map((customer) => {
      const entry = stats.get(customer.id) ?? { count: 0, spent: 0, last: null };
      return {
        ...customer,
        order_count: entry.count,
        total_spent: entry.spent,
        last_order_at: entry.last,
      };
    });
  }

  const db = await readLocalDb();
  for (const order of db.orders) {
    const current = stats.get(order.customer_id) ?? { count: 0, spent: 0, last: null };
    current.count += 1;
    if (order.payment_status === "paid" && order.order_status !== "cancelled") {
      current.spent += order.total_amount;
    }
    if (!current.last || order.created_at > current.last) current.last = order.created_at;
    stats.set(order.customer_id, current);
  }

  return [...db.customers]
    .map((customer) => {
      const entry = stats.get(customer.id) ?? { count: 0, spent: 0, last: null };
      return {
        ...customer,
        order_count: entry.count,
        total_spent: entry.spent,
        last_order_at: entry.last,
      };
    })
    .sort((a, b) => b.total_spent - a.total_spent);
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export async function getDashboardStats(): Promise<DashboardStats> {
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const [{ data: orders, error }, { count }] = await Promise.all([
      supabase
        .from("orders")
        .select("*, customer:customers(*), service:services(*), payments(*), audit_logs(*)")
        .order("created_at", { ascending: false }),
      supabase.from("chat_sessions").select("id", { count: "exact", head: true }).eq("is_active", true),
    ]);
    if (error) throw new AppError("Gagal memuat ringkasan dashboard", { code: "db_error" });
    const hydrated = ((orders ?? []) as Order[]).map(normalizeJoinedOrder);
    return computeDashboardStats(hydrated, count ?? 0);
  }

  const db = await readLocalDb();
  const hydrated = byNewest(db.orders).map((order) => hydrateOrder(db, order));
  const activeChats = db.chat_sessions.filter((session) => session.is_active).length;
  return computeDashboardStats(hydrated, activeChats);
}

// ---------------------------------------------------------------------------
// Chat sessions
// ---------------------------------------------------------------------------

export async function getChatSession(phoneNumber: string): Promise<ChatSession | null> {
  const phone = normalizePhoneNumber(phoneNumber);
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const { data } = await supabase
      .from("chat_sessions")
      .select("*")
      .eq("phone_number", phone)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return (data as ChatSession | null) ?? null;
  }
  const db = await readLocalDb();
  const session = [...db.chat_sessions]
    .filter((item) => item.phone_number === phone && item.is_active)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  return session ? { ...session, messages: [...session.messages] } : null;
}

export async function saveChatSession(phoneNumber: string, messages: ChatMessage[]): Promise<ChatSession> {
  const phone = normalizePhoneNumber(phoneNumber);
  const recent = messages.slice(-24);
  const now = new Date().toISOString();

  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    const existing = await getChatSession(phone);
    if (existing) {
      const { data, error } = await supabase
        .from("chat_sessions")
        .update({ messages: recent, updated_at: now })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) throw new AppError("Gagal menyimpan sesi chat", { code: "db_error" });
      return data as ChatSession;
    }
    const { data, error } = await supabase
      .from("chat_sessions")
      .insert({ phone_number: phone, messages: recent, is_active: true, updated_at: now })
      .select("*")
      .single();
    if (error) throw new AppError("Gagal membuat sesi chat", { code: "db_error" });
    return data as ChatSession;
  }

  return mutateLocalDb((db) => {
    let session = db.chat_sessions.find((item) => item.phone_number === phone && item.is_active);
    if (session) {
      session.messages = recent;
      session.updated_at = now;
    } else {
      session = {
        id: randomUUID(),
        phone_number: phone,
        messages: recent,
        is_active: true,
        updated_at: now,
      };
      db.chat_sessions.push(session);
    }
    return { ...session, messages: [...session.messages] };
  });
}

export async function resetChatSession(phoneNumber: string): Promise<void> {
  const phone = normalizePhoneNumber(phoneNumber);
  if (supabaseEnabled()) {
    const supabase = createSupabaseAdminClient();
    await supabase
      .from("chat_sessions")
      .update({ is_active: false, messages: [], updated_at: new Date().toISOString() })
      .eq("phone_number", phone)
      .eq("is_active", true);
    return;
  }
  await mutateLocalDb((db) => {
    for (const session of db.chat_sessions) {
      if (session.phone_number === phone && session.is_active) {
        session.is_active = false;
        session.messages = [];
        session.updated_at = new Date().toISOString();
      }
    }
  });
}

// Exposed for tests / helper use
export function describeOrderStep(order: Order): string {
  const next = NEXT_STATUS[order.order_status];
  const eta = next ? ` Berikutnya: ${ORDER_STATUS_LABEL[next]}.` : "";
  return `Pesanan ${order.order_code} · ${ORDER_STATUS_LABEL[order.order_status]} · jadwal jemput ${formatShortDateTimeId(order.pickup_schedule)}.${eta}`;
}

export type { AuditLog, PaymentStatus, PaymentMethod };
