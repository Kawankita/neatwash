"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Banknote,
  Bot,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Database,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Truck,
  Wallet,
} from "lucide-react";
import type { DashboardStats, Order, OrderStatus } from "@/lib/types";
import { orderSnapshot } from "@/lib/order-snapshot";
import {
  ORDER_STATUS_LABEL,
  cn,
  formatCompactRupiah,
  formatNumber,
  formatRupiah,
  formatShortDateTimeId,
  initials,
} from "@/lib/utils";
import { OrderStatusBadge, PaymentStatusBadge, TrendPill } from "@/components/admin/Badge";
import { OrderDrawer } from "@/components/admin/OrderDrawer";
import { RevenueChart } from "@/components/admin/RevenueChart";

export interface IntegrationModes {
  gemini: boolean;
  whatsapp: boolean;
  midtrans: boolean;
  supabase: boolean;
}

interface DashboardClientProps {
  stats: DashboardStats;
  greeting: string;
  userName: string;
  monthLabel: string;
  modes: IntegrationModes;
}

const FILTERABLE: (OrderStatus | "all")[] = [
  "all",
  "pending_confirmation",
  "pickup_scheduled",
  "picked_up",
  "weighed",
  "awaiting_payment",
  "in_process",
  "delivering",
  "completed",
  "cancelled",
];

export function DashboardClient({ stats, greeting, userName, monthLabel, modes }: DashboardClientProps) {
  const router = useRouter();
  const firstName = userName.split(/\s+/)[0] || userName;
  const [orders, setOrders] = useState<Order[]>(stats.recentOrders);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [selected, setSelected] = useState<Order | null>(null);

  // Server refreshes (live polling) push fresh recent orders without touching
  // the search/filter inputs; keep the open drawer in sync when data changed.
  useEffect(() => {
    setOrders(stats.recentOrders);
    setSelected((current) => {
      if (!current) return current;
      const fresh = stats.recentOrders.find((order) => order.id === current.id);
      return fresh && orderSnapshot(fresh) !== orderSnapshot(current) ? fresh : current;
    });
  }, [stats.recentOrders]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.order_status !== statusFilter) return false;
      if (!query) return true;
      return [order.order_code, order.customer?.name ?? "", order.service?.name ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [orders, search, statusFilter]);

  const pickupPercent = Math.min(100, Math.round((stats.pickupDone / Math.max(1, stats.pickupTarget)) * 100));
  const paidMonthTotal = Math.max(1, stats.monthQris + stats.monthCod);
  const qrisShare = Math.round((stats.monthQris / paidMonthTotal) * 100);
  const codShare = 100 - qrisShare;

  const onUpdated = (updated: Order) => {
    setOrders((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    setSelected((current) => (current?.id === updated.id ? updated : current));
    router.refresh();
  };

  return (
    <div className="space-y-5">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-admin-ink sm:text-[30px]">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-[13px] text-admin-muted">
            Pantau pesanan AI WhatsApp, jadwal jemput kurir, dan pembayaran hari ini (WIB).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-admin-border bg-admin-surface px-3.5 text-[12px] font-medium text-admin-ink-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-admin-success opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-admin-success" />
            </span>
            Data real-time · {monthLabel}
          </span>
        </div>
      </div>

      {/* Bento row 1 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Month revenue */}
        <section className="admin-card flex flex-col justify-between gap-5 p-5 sm:p-6 xl:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[12px] font-medium text-admin-muted">Pendapatan Bulan Ini</p>
                <p className="mt-0.5 text-[11px] text-admin-muted/80">{monthLabel} · hanya pesanan lunas</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-admin-subtle text-admin-ink-2">
                <CircleDollarSign className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-4 font-display text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums text-admin-ink sm:text-[40px]">
              {formatRupiah(stats.monthRevenue)}
            </p>
            <div className="mt-3">
              <TrendPill value={stats.monthRevenueChange} suffix="dibanding bulan lalu" />
            </div>

            <div className="mt-6">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-admin-subtle" aria-hidden="true">
                <span className="h-full bg-[#F45D22]" style={{ width: `${qrisShare}%` }} />
                <span className="h-full bg-admin-charcoal" style={{ width: `${codShare}%` }} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-admin-subtle px-3.5 py-3">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-admin-muted">
                    <span className="h-2 w-2 rounded-full bg-[#F45D22]" aria-hidden="true" />
                    QRIS · {qrisShare}%
                  </p>
                  <p className="mt-1 font-display text-[17px] font-bold tabular-nums text-admin-ink">
                    {formatRupiah(stats.monthQris)}
                  </p>
                </div>
                <div className="rounded-2xl bg-admin-subtle px-3.5 py-3">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-admin-muted">
                    <span className="h-2 w-2 rounded-full bg-admin-charcoal" aria-hidden="true" />
                    COD · {codShare}%
                  </p>
                  <p className="mt-1 font-display text-[17px] font-bold tabular-nums text-admin-ink">
                    {formatRupiah(stats.monthCod)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-admin-muted">Ringkasan Metode</p>
            <div className="mt-2.5 grid grid-cols-3 gap-2.5">
              <MethodSummary label="QRIS" value={formatCompactRupiah(stats.monthQris)} note="Aktif" tone="orange" />
              <MethodSummary label="COD" value={formatCompactRupiah(stats.monthCod)} note="Aktif" tone="dark" />
              <MethodSummary
                label="Unpaid"
                value={formatCompactRupiah(stats.monthUnpaid)}
                note={`${stats.unpaidCount} order`}
                tone="warn"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/admin/services?new=1"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-admin-charcoal px-4 text-[13px] font-semibold text-admin-on-charcoal transition-all hover:opacity-90 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Layanan
            </Link>
            <Link
              href="/admin/orders"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-admin-border bg-admin-surface px-4 text-[13px] font-semibold text-admin-ink transition-colors hover:bg-admin-subtle"
            >
              Konfirmasi Cepat
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* 2x2 KPI */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-7">
          <KpiCard
            icon={ShoppingBag}
            label="Pesanan Hari Ini"
            value={formatNumber(stats.todayOrders)}
            unit="order"
            trend={<TrendPill value={stats.todayOrdersChange} suffix="dari kemarin" />}
            footer={`${stats.monthOrders} pesanan bulan ini`}
          />
          <KpiCard
            icon={Truck}
            label="Menunggu Jemput"
            value={formatNumber(stats.waitingPickup + stats.statusCounts.picked_up)}
            unit="order"
            footer={`${stats.couriersOnDuty} kurir bertugas · ${stats.statusCounts.pickup_scheduled} dijadwalkan`}
            href="/admin/orders?status=pickup_scheduled"
          />
          <KpiCard
            icon={QrCode}
            label="Pendapatan QRIS"
            value={formatRupiah(stats.qrisToday)}
            hero
            trend={<TrendPill value={stats.qrisTodayChange} suffix="hari ini" inverted />}
            footer="Terverifikasi webhook Midtrans"
          />
          <KpiCard
            icon={Banknote}
            label="Pendapatan COD"
            value={formatRupiah(stats.codToday)}
            trend={<TrendPill value={stats.codTodayChange} suffix="hari ini" />}
            footer={`${stats.unpaidCount} pesanan belum dibayar`}
          />
        </div>
      </div>

      {/* Bento row 2 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="admin-card p-5 sm:p-6 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-semibold text-admin-ink">Tren Pendapatan 7 Hari</h2>
              <p className="mt-0.5 text-[12px] text-admin-muted">Pemasukan harian QRIS &amp; COD (Rp)</p>
            </div>
            <div className="flex items-center gap-4 text-[12px] font-medium text-admin-ink-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F45D22]" aria-hidden="true" />
                QRIS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-admin-charcoal" aria-hidden="true" />
                COD
              </span>
            </div>
          </div>
          <div className="mt-4">
            <RevenueChart data={stats.revenueLast7Days} />
          </div>
        </section>

        <div className="flex flex-col gap-4 xl:col-span-5">
          <section className="admin-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-semibold text-admin-ink">Kapasitas Penjemputan</h2>
                <p className="mt-0.5 text-[12px] text-admin-muted">Pesanan diproses bulan ini</p>
              </div>
              <span className="rounded-full bg-[#FFE9DF] px-3 py-1 text-[12px] font-bold tabular-nums text-[#C2410C] dark:bg-[#F45D22]/15 dark:text-[#FF9A6C]">
                {pickupPercent}%
              </span>
            </div>

            <div className="mt-4 flex items-end justify-between gap-4">
              <p className="font-display text-[30px] font-bold leading-none tabular-nums text-admin-ink">
                {formatNumber(stats.pickupDone)}
                <span className="ml-1.5 text-[14px] font-medium text-admin-muted">/ {stats.pickupTarget} order</span>
              </p>
              <p className="text-right text-[12px] leading-snug text-admin-muted">
                <span className="block font-semibold text-admin-ink">
                  {Math.max(0, stats.pickupTarget - stats.pickupDone)} order lagi
                </span>
                menuju target bulanan
              </p>
            </div>

            <div
              className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-admin-subtle"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pickupPercent}
              aria-label="Kapasitas penjemputan bulan ini"
            >
              <span
                className="block h-full rounded-full bg-gradient-to-r from-[#F45D22] to-[#FFB088]"
                style={{ width: `${Math.max(4, pickupPercent)}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <MiniStat label="Dijadwalkan" value={stats.statusCounts.pickup_scheduled} />
              <MiniStat label="Dijemput" value={stats.statusCounts.picked_up} />
              <MiniStat label="Dicuci" value={stats.statusCounts.in_process} />
            </div>
          </section>

          <section className="admin-card flex-1 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-[17px] font-semibold text-admin-ink">Status Integrasi Sistem</h2>
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-semibold",
                  modes.gemini && modes.whatsapp && modes.midtrans
                    ? "bg-admin-success/10 text-admin-success"
                    : "bg-admin-warning/10 text-admin-warning",
                )}
              >
                {modes.gemini && modes.whatsapp && modes.midtrans ? "Semua Online" : "Mode Demo Lokal"}
              </span>
            </div>

            <ul className="mt-4 divide-y divide-admin-border">
              <IntegrationRow
                icon={Bot}
                name="AI WhatsApp Bot"
                meta={`${stats.activeChatSessions} sesi chat aktif`}
                status={modes.gemini ? "Aktif" : "Fallback"}
                ok={modes.gemini}
              />
              <IntegrationRow
                icon={Bot}
                name="WhatsApp Cloud API"
                meta={modes.whatsapp ? "Balasan otomatis terkirim" : "Token belum diatur · balasan hanya di log"}
                status={modes.whatsapp ? "Terhubung" : "Belum diatur"}
                ok={modes.whatsapp}
              />
              <IntegrationRow
                icon={QrCode}
                name="Midtrans QRIS"
                meta={`${stats.unpaidCount} tagihan unpaid`}
                status={modes.midtrans ? "Online" : "Mode demo"}
                ok={modes.midtrans}
              />
              <IntegrationRow
                icon={Database}
                name="Backend Data"
                meta={modes.supabase ? "Supabase Postgres + RLS" : "Penyimpanan lokal (.data JSON)"}
                status={modes.supabase ? "Supabase" : "Lokal"}
                ok
              />
            </ul>
          </section>
        </div>
      </div>

      {/* Recent orders */}
      <section className="admin-card overflow-hidden">
        <div className="flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-[17px] font-semibold text-admin-ink">Pesanan Terbaru</h2>
            <p className="mt-0.5 text-[12px] text-admin-muted">
              5 pesanan terakhir yang masuk dari landing page &amp; asisten WhatsApp.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <label htmlFor="dashboard-order-search" className="sr-only">
                Cari pesanan terbaru
              </label>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted" aria-hidden="true" />
              <input
                id="dashboard-order-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari kode, pelanggan, layanan…"
                maxLength={80}
                className="h-11 w-full rounded-full border border-admin-border bg-admin-subtle pl-10 pr-4 text-[13px] text-admin-ink placeholder:text-admin-muted focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20 sm:w-[250px]"
              />
            </div>
            <div>
              <label htmlFor="dashboard-order-status" className="sr-only">
                Filter status pesanan
              </label>
              <select
                id="dashboard-order-status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as OrderStatus | "all")}
                className="h-11 w-full rounded-full border border-admin-border bg-admin-subtle px-4 text-[13px] font-medium text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20 sm:w-[190px]"
              >
                {FILTERABLE.map((value) => (
                  <option key={value} value={value}>
                    {value === "all" ? "Semua Status" : ORDER_STATUS_LABEL[value]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center gap-2 border-t border-admin-border px-5 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-admin-subtle text-admin-muted">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-[14px] font-semibold text-admin-ink">Tidak ada pesanan yang cocok</p>
            <p className="max-w-sm text-[13px] leading-relaxed text-admin-muted">
              Coba kata kunci lain atau reset filter status untuk melihat semua pesanan terbaru.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto border-t border-admin-border md:block">
              <table className="w-full min-w-[860px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-admin-border bg-admin-subtle/60 text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
                    <th scope="col" className="px-6 py-3">Kode Order</th>
                    <th scope="col" className="px-4 py-3">Pelanggan &amp; Layanan</th>
                    <th scope="col" className="px-4 py-3">Total Bayar</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Jadwal Jemput</th>
                    <th scope="col" className="px-6 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="group transition-colors hover:bg-admin-subtle/60">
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
                              {order.service?.name ?? "Layanan"} · {formatNumber(order.actual_qty ?? order.estimated_qty)}{" "}
                              {order.service?.unit ?? "kg"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <p className="font-semibold tabular-nums text-admin-ink">{formatRupiah(order.total_amount)}</p>
                        <p className="mt-0.5 text-[11px] text-admin-muted">{order.payment_method}</p>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <OrderStatusBadge status={order.order_status} />
                        {order.payment_method === "QRIS" && order.payment_status !== "paid" && order.order_status !== "cancelled" ? (
                          <div className="mt-1.5">
                            <PaymentStatusBadge status={order.payment_status} />
                          </div>
                        ) : null}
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

            <ul className="divide-y divide-admin-border border-t border-admin-border md:hidden">
              {filteredOrders.map((order) => (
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
                          {order.service?.unit} · {order.payment_method}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-admin-ink">
                        {formatRupiah(order.total_amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <OrderStatusBadge status={order.order_status} />
                      <span className="text-[11px] text-admin-muted">{formatShortDateTimeId(order.pickup_schedule)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-admin-border px-5 py-4 sm:px-6">
          <p className="text-[12px] text-admin-muted">
            Menampilkan {filteredOrders.length} dari {orders.length} pesanan terbaru
            {search || statusFilter !== "all" ? " (terfilter)" : ""}
          </p>
          <Link
            href="/admin/orders"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-[#C2410C] transition-colors hover:bg-[#FFE9DF] dark:text-[#FF9A6C] dark:hover:bg-[#F45D22]/15"
          >
            Lihat semua pesanan
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <OrderDrawer order={selected} onClose={() => setSelected(null)} onUpdated={onUpdated} />
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  unit,
  trend,
  footer,
  hero = false,
  href,
}: {
  icon: typeof ShoppingBag;
  label: string;
  value: string;
  unit?: string;
  trend?: React.ReactNode;
  footer?: string;
  hero?: boolean;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-2xl",
            hero ? "bg-white/20 text-white" : "bg-admin-subtle text-admin-ink-2",
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {href ? (
          <ArrowUpRight
            className={cn("h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5", hero ? "text-white/80" : "text-admin-muted")}
            aria-hidden="true"
          />
        ) : null}
      </div>
      <div className="mt-4">
        <p className={cn("text-[12px] font-medium", hero ? "text-white/85" : "text-admin-muted")}>{label}</p>
        <p
          className={cn(
            "mt-1 font-display font-bold leading-none tracking-[-0.02em] tabular-nums",
            hero ? "text-white" : "text-admin-ink",
            value.length > 12 ? "text-[26px] sm:text-[28px]" : "text-[32px] sm:text-[36px]",
          )}
        >
          {value}
          {unit ? (
            <span className={cn("ml-1.5 text-[13px] font-medium", hero ? "text-white/80" : "text-admin-muted")}>{unit}</span>
          ) : null}
        </p>
        {trend ? <div className={cn("mt-2.5", hero && "text-white")}>{trend}</div> : null}
      </div>
      {footer ? (
        <p className={cn("mt-auto pt-4 text-[12px]", hero ? "text-white/75" : "text-admin-muted")}>{footer}</p>
      ) : null}
    </>
  );

  const classes = cn(
    "group flex min-h-[168px] flex-col rounded-[20px] border p-5 transition-all sm:p-6",
    hero
      ? "border-transparent bg-[#F45D22] text-white shadow-[0_20px_40px_-24px_rgba(244,93,34,0.85)] hover:brightness-[1.03]"
      : "border-admin-border bg-admin-surface shadow-[0_1px_2px_rgba(20,20,20,0.04)] hover:border-admin-charcoal/20",
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {body}
      </Link>
    );
  }
  return <div className={classes}>{body}</div>;
}

function MethodSummary({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  tone: "orange" | "dark" | "warn";
}) {
  return (
    <div className="rounded-2xl border border-admin-border px-3 py-2.5">
      <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-admin-muted">
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            tone === "orange" && "bg-[#F45D22]",
            tone === "dark" && "bg-admin-charcoal",
            tone === "warn" && "bg-admin-warning",
          )}
          aria-hidden="true"
        />
        {label}
      </p>
      <p className="mt-1 font-display text-[15px] font-bold tabular-nums text-admin-ink">{value}</p>
      <p className="text-[11px] text-admin-muted">{note}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-admin-subtle px-3 py-2.5 text-center">
      <p className="font-display text-[18px] font-bold tabular-nums text-admin-ink">{value}</p>
      <p className="mt-0.5 text-[11px] text-admin-muted">{label}</p>
    </div>
  );
}

function IntegrationRow({
  icon: Icon,
  name,
  meta,
  status,
  ok,
}: {
  icon: typeof Bot;
  name: string;
  meta: string;
  status: string;
  ok: boolean;
}) {
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-admin-subtle text-admin-ink-2">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-admin-ink">{name}</p>
        <p className="mt-0.5 truncate text-[11px] text-admin-muted">{meta}</p>
      </div>
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
          ok ? "bg-admin-success/10 text-admin-success" : "bg-admin-warning/10 text-admin-warning",
        )}
      >
        {ok ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <Wallet className="h-3 w-3" aria-hidden="true" />}
        {status}
      </span>
    </li>
  );
}
