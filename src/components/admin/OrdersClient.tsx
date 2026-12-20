"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  FilterX,
  LoaderCircle,
  PackageSearch,
  Search,
  ShoppingBag,
} from "lucide-react";
import type { Order, OrderStatus, PaginatedResult } from "@/lib/types";
import { ORDER_STATUSES } from "@/lib/types";
import { orderSnapshot } from "@/lib/order-snapshot";
import type { OrderListQuery } from "@/lib/schemas";
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_SHORT_LABEL,
  cn,
  displayPhoneNumber,
  formatNumber,
  formatRupiah,
  formatShortDateTimeId,
  initials,
} from "@/lib/utils";
import { MethodBadge, OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/Badge";
import { OrderDrawer } from "@/components/admin/OrderDrawer";

interface OrdersClientProps {
  result: PaginatedResult<Order>;
  query: OrderListQuery;
  statusCounts: Record<OrderStatus, number>;
  totalOrders: number;
}

const PAGE_SIZES = [10, 20, 50];

export function OrdersClient({ result, query, statusCounts, totalOrders }: OrdersClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [items, setItems] = useState(result.items);
  const [selected, setSelected] = useState<Order | null>(null);
  const [searchInput, setSearchInput] = useState(query.search);
  const lastPushedSearch = useRef(query.search);

  useEffect(() => {
    setItems(result.items);
    setSelected((current) => {
      if (!current) return current;
      const fresh = result.items.find((item) => item.id === current.id);
      return fresh && orderSnapshot(fresh) !== orderSnapshot(current) ? fresh : current;
    });
  }, [result]);

  useEffect(() => {
    setSearchInput(query.search);
    lastPushedSearch.current = query.search;
  }, [query.search]);

  const navigate = (patch: {
    search?: string;
    status?: OrderListQuery["status"];
    payment?: OrderListQuery["payment"];
    paymentStatus?: OrderListQuery["paymentStatus"];
    page?: number;
    pageSize?: number;
  }) => {
    const next = {
      search: query.search,
      status: query.status,
      payment: query.payment,
      paymentStatus: query.paymentStatus,
      page: query.page,
      pageSize: query.pageSize,
      ...patch,
    };
    if (
      patch.page === undefined &&
      (patch.search !== undefined ||
        patch.status !== undefined ||
        patch.payment !== undefined ||
        patch.paymentStatus !== undefined ||
        patch.pageSize !== undefined)
    ) {
      next.page = 1;
    }
    const params = new URLSearchParams();
    if (next.search) params.set("search", next.search);
    if (next.status !== "all") params.set("status", next.status);
    if (next.payment !== "all") params.set("payment", next.payment);
    if (next.paymentStatus !== "all") params.set("paymentStatus", next.paymentStatus);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    if (next.pageSize && next.pageSize !== 10) params.set("pageSize", String(next.pageSize));
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/admin/orders?${qs}` : "/admin/orders", { scroll: false });
    });
  };

  // Debounced search → URL. Only pushes when the user actually changed the input.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === lastPushedSearch.current) return;
    const timer = window.setTimeout(() => {
      lastPushedSearch.current = trimmed;
      navigate({ search: trimmed });
    }, 380);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (query.search) count += 1;
    if (query.status !== "all") count += 1;
    if (query.payment !== "all") count += 1;
    if (query.paymentStatus !== "all") count += 1;
    return count;
  }, [query]);

  const onUpdated = (updated: Order) => {
    setItems((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
    setSelected((current) => (current?.id === updated.id ? updated : current));
    router.refresh();
  };

  const resetFilters = () => {
    setSearchInput("");
    lastPushedSearch.current = "";
    startTransition(() => {
      router.push("/admin/orders", { scroll: false });
    });
  };

  const pageNumbers = buildPageNumbers(result.page, result.totalPages);
  const startIndex = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const endIndex = Math.min(result.total, result.page * result.pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-admin-ink sm:text-[30px]">
            Pesanan
          </h1>
          <p className="mt-1 text-[13px] text-admin-muted">
            Kelola seluruh pesanan: konfirmasi jemput, catat berat aktual, kirim tagihan QRIS, dan pantau audit log.
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-admin-border bg-admin-surface px-3.5 py-2 text-[12px] font-medium text-admin-ink-2">
          <ShoppingBag className="h-4 w-4 text-[#F45D22]" aria-hidden="true" />
          {formatNumber(totalOrders)} total pesanan
        </div>
      </div>

      {/* Status chips */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <button
          type="button"
          onClick={() => navigate({ status: "all" })}
          aria-pressed={query.status === "all"}
          className={cn(
            "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold transition-colors",
            query.status === "all"
              ? "border-admin-charcoal bg-admin-charcoal text-admin-on-charcoal"
              : "border-admin-border bg-admin-surface text-admin-ink-2 hover:border-admin-charcoal/30 hover:text-admin-ink",
          )}
        >
          Semua
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
              query.status === "all" ? "bg-white/20 text-admin-on-charcoal" : "bg-admin-subtle text-admin-muted",
            )}
          >
            {totalOrders}
          </span>
        </button>
        {ORDER_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => navigate({ status })}
            aria-pressed={query.status === status}
            className={cn(
              "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition-colors",
              query.status === status
                ? "border-admin-charcoal bg-admin-charcoal text-admin-on-charcoal"
                : "border-admin-border bg-admin-surface text-admin-ink-2 hover:border-admin-charcoal/30 hover:text-admin-ink",
            )}
          >
            {ORDER_STATUS_SHORT_LABEL[status]}
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                query.status === status ? "bg-white/20 text-admin-on-charcoal" : "bg-admin-subtle text-admin-muted",
              )}
            >
              {statusCounts[status] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {/* Filter bar */}
      <div className="admin-card p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <label htmlFor="orders-search" className="sr-only">
              Cari pesanan
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted" aria-hidden="true" />
            <input
              id="orders-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari kode order, nama pelanggan, no. HP, layanan…"
              maxLength={80}
              className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle pl-10 pr-4 text-[13px] text-admin-ink placeholder:text-admin-muted focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
            />
            {isPending ? (
              <LoaderCircle
                className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#F45D22]"
                aria-hidden="true"
              />
            ) : null}
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="orders-payment" className="sr-only">
              Metode pembayaran
            </label>
            <select
              id="orders-payment"
              value={query.payment}
              onChange={(event) => navigate({ payment: event.target.value as "all" | "COD" | "QRIS" })}
              className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3.5 text-[13px] font-medium text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
            >
              <option value="all">Semua metode bayar</option>
              <option value="COD">COD (Tunai)</option>
              <option value="QRIS">QRIS</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="orders-payment-status" className="sr-only">
              Status pembayaran
            </label>
            <select
              id="orders-payment-status"
              value={query.paymentStatus}
              onChange={(event) =>
                navigate({ paymentStatus: event.target.value as "all" | "unpaid" | "paid" | "expired" })
              }
              className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3.5 text-[13px] font-medium text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
            >
              <option value="all">Semua status bayar</option>
              <option value="unpaid">Belum Bayar</option>
              <option value="paid">Lunas</option>
              <option value="expired">Kedaluwarsa</option>
            </select>
          </div>

          <div className="flex gap-2 lg:col-span-2">
            <div className="flex-1">
              <label htmlFor="orders-page-size" className="sr-only">
                Baris per halaman
              </label>
              <select
                id="orders-page-size"
                value={query.pageSize}
                onChange={(event) => navigate({ pageSize: Number(event.target.value) })}
                className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3 text-[13px] font-medium text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size} / hal
                  </option>
                ))}
              </select>
            </div>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={resetFilters}
                aria-label="Reset semua filter"
                title="Reset filter"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-admin-border bg-admin-surface text-admin-ink-2 transition-colors hover:border-admin-danger/40 hover:text-admin-danger"
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Table */}
      <section className="admin-card overflow-hidden" aria-busy={isPending}>
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-5 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-admin-subtle text-admin-muted">
              <PackageSearch className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="font-display text-[17px] font-semibold text-admin-ink">Tidak ada pesanan ditemukan</h2>
            <p className="max-w-sm text-[13px] leading-relaxed text-admin-muted">
              {activeFilterCount > 0
                ? "Coba longgarkan filter atau gunakan kata kunci lain untuk menemukan pesanan."
                : "Pesanan baru dari WhatsApp dan halaman utama akan tampil di sini."}
            </p>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-admin-charcoal px-5 text-[13px] font-semibold text-admin-on-charcoal"
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
                Reset filter
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className={cn("hidden overflow-x-auto transition-opacity md:block", isPending && "opacity-60")}>
              <table className="w-full min-w-[980px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-admin-border bg-admin-subtle/60 text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
                    <th scope="col" className="px-6 py-3">Kode Order</th>
                    <th scope="col" className="px-4 py-3">Pelanggan</th>
                    <th scope="col" className="px-4 py-3">Layanan &amp; Jumlah</th>
                    <th scope="col" className="px-4 py-3">Total &amp; Bayar</th>
                    <th scope="col" className="px-4 py-3">Status Pesanan</th>
                    <th scope="col" className="px-4 py-3">Jadwal Jemput</th>
                    <th scope="col" className="px-6 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border">
                  {items.map((order) => (
                    <tr key={order.id} className="transition-colors hover:bg-admin-subtle/60">
                      <td className="px-6 py-3.5 align-middle">
                        <p className="font-mono text-[12px] font-semibold text-admin-ink">{order.order_code}</p>
                        <p className="mt-0.5 text-[11px] text-admin-muted">{formatShortDateTimeId(order.created_at)}</p>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-admin-subtle text-[11px] font-bold text-admin-ink-2">
                            {initials(order.customer?.name ?? "?")}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-admin-ink">{order.customer?.name ?? "-"}</p>
                            <p className="mt-0.5 truncate text-[12px] text-admin-muted">
                              {order.customer?.phone_number ? displayPhoneNumber(order.customer.phone_number) : "-"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <p className="font-medium text-admin-ink">{order.service?.name ?? "Layanan"}</p>
                        <p className="mt-0.5 text-[12px] text-admin-muted">
                          {order.actual_qty !== null
                            ? `${formatNumber(order.actual_qty)} ${order.service?.unit ?? "kg"} aktual`
                            : `Est. ${formatNumber(order.estimated_qty)} ${order.service?.unit ?? "kg"}`}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <p className="font-semibold tabular-nums text-admin-ink">{formatRupiah(order.total_amount)}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <MethodBadge method={order.payment_method} />
                          <PaymentStatusBadge status={order.payment_status} />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <OrderStatusBadge status={order.order_status} />
                      </td>
                      <td className="px-4 py-3.5 align-middle text-[12px] text-admin-ink-2">
                        {formatShortDateTimeId(order.pickup_schedule)}
                      </td>
                      <td className="px-6 py-3.5 text-right align-middle">
                        <button
                          type="button"
                          onClick={() => setSelected(order)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-admin-border bg-admin-surface px-3.5 text-[12px] font-semibold text-admin-ink transition-colors hover:border-[#F45D22] hover:text-[#C2410C] dark:hover:text-[#FF9A6C]"
                        >
                          Detail
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className={cn("divide-y divide-admin-border transition-opacity md:hidden", isPending && "opacity-60")}>
              {items.map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(order)}
                    className="flex w-full flex-col gap-2.5 px-5 py-4 text-left transition-colors hover:bg-admin-subtle/60"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-semibold text-admin-muted">{order.order_code}</p>
                        <p className="mt-0.5 truncate text-[14px] font-semibold text-admin-ink">
                          {order.customer?.name ?? "-"}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-admin-muted">
                          {order.service?.name} · {formatNumber(order.actual_qty ?? order.estimated_qty)}{" "}
                          {order.service?.unit}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-admin-ink">
                        {formatRupiah(order.total_amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <OrderStatusBadge status={order.order_status} />
                      <MethodBadge method={order.payment_method} />
                      <PaymentStatusBadge status={order.payment_status} />
                    </div>
                    <p className="text-[11px] text-admin-muted">Jemput {formatShortDateTimeId(order.pickup_schedule)}</p>
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-admin-border px-5 py-4 sm:flex-row sm:px-6">
              <p className="text-[12px] text-admin-muted">
                Menampilkan <span className="font-semibold text-admin-ink">{startIndex}–{endIndex}</span> dari{" "}
                <span className="font-semibold text-admin-ink">{result.total}</span> pesanan · filter status:{" "}
                {query.status === "all" ? "Semua" : ORDER_STATUS_LABEL[query.status]}
              </p>
              {result.totalPages > 1 ? (
                <nav aria-label="Navigasi halaman pesanan" className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate({ page: Math.max(1, result.page - 1) })}
                    disabled={result.page <= 1 || isPending}
                    aria-label="Halaman sebelumnya"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-admin-border bg-admin-surface text-admin-ink transition-colors hover:bg-admin-subtle disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {pageNumbers.map((value, index) =>
                    value === "ellipsis" ? (
                      <span key={`gap-${index}`} className="px-1 text-[12px] text-admin-muted" aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <button
                        key={value}
                        type="button"
                        onClick={() => navigate({ page: value })}
                        aria-current={value === result.page ? "page" : undefined}
                        aria-label={`Halaman ${value}`}
                        className={cn(
                          "h-10 min-w-10 rounded-full px-3 text-[13px] font-semibold tabular-nums transition-colors",
                          value === result.page
                            ? "bg-admin-charcoal text-admin-on-charcoal"
                            : "border border-admin-border bg-admin-surface text-admin-ink-2 hover:bg-admin-subtle",
                        )}
                      >
                        {value}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={() => navigate({ page: Math.min(result.totalPages, result.page + 1) })}
                    disabled={result.page >= result.totalPages || isPending}
                    aria-label="Halaman berikutnya"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-admin-border bg-admin-surface text-admin-ink transition-colors hover:bg-admin-subtle disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </nav>
              ) : null}
            </div>
          </>
        )}
      </section>

      <OrderDrawer order={selected} onClose={() => setSelected(null)} onUpdated={onUpdated} />
    </div>
  );
}

function buildPageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set<number>([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const result: (number | "ellipsis")[] = [];
  let previous = 0;
  for (const page of sorted) {
    if (previous && page - previous > 1) result.push("ellipsis");
    result.push(page);
    previous = page;
  }
  return result;
}
