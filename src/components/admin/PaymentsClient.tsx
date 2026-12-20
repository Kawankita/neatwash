"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FilterX,
  LoaderCircle,
  QrCode,
  Search,
  WalletCards,
} from "lucide-react";
import type { Order, Payment } from "@/lib/types";
import {
  PAYMENT_STATUS_LABEL,
  cn,
  displayPhoneNumber,
  formatCompactRupiah,
  formatDateTimeId,
  formatRupiah,
  initials,
} from "@/lib/utils";
import { PaymentStatusBadge } from "@/components/admin/Badge";
import { OrderDrawer } from "@/components/admin/OrderDrawer";

export interface PaymentRow extends Payment {
  order?: Order;
}

interface PaymentsClientProps {
  payments: PaymentRow[];
}

type StatusFilter = "all" | "paid" | "unpaid" | "expired";
type ProviderFilter = "all" | "midtrans" | "manual_cod";

export function PaymentsClient({ payments }: PaymentsClientProps) {
  const router = useRouter();
  const [rows, setRows] = useState<PaymentRow[]>(payments);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [providerFilter, setProviderFilter] = useState<ProviderFilter>("all");
  const [selected, setSelected] = useState<Order | null>(null);
  const [loadingOrderId, setLoadingOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Live server refreshes replace the payments list while keeping filters.
  useEffect(() => {
    setRows(payments);
  }, [payments]);

  const summary = useMemo(() => {
    const paid = rows.filter((row) => row.status === "paid");
    const unpaid = rows.filter((row) => row.status === "unpaid");
    const sum = (items: PaymentRow[]) => items.reduce((total, row) => total + row.amount, 0);
    return {
      paidTotal: sum(paid),
      paidCount: paid.length,
      unpaidTotal: sum(unpaid),
      unpaidCount: unpaid.length,
      qrisTotal: sum(paid.filter((row) => row.provider === "midtrans")),
      codTotal: sum(paid.filter((row) => row.provider === "manual_cod")),
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (providerFilter !== "all" && row.provider !== providerFilter) return false;
      if (!query) return true;
      return [
        row.reference_id ?? "",
        row.order?.order_code ?? "",
        row.order?.customer?.name ?? "",
        row.order?.customer?.phone_number ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [rows, search, statusFilter, providerFilter]);

  const openOrder = async (orderId: string) => {
    setError(null);
    setLoadingOrderId(orderId);
    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as { data?: Order; error?: string } | null;
      if (!response.ok || !payload?.data) {
        setError(payload?.error ?? "Gagal memuat detail pesanan.");
        return;
      }
      setSelected(payload.data);
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoadingOrderId(null);
    }
  };

  const onUpdated = (updated: Order) => {
    setSelected(updated);
    setRows((current) =>
      current.map((row) => {
        if (row.order_id !== updated.id) return row;
        const latest = (updated.payments ?? []).find((payment) => payment.id === row.id);
        return latest
          ? { ...row, ...latest, order: { ...updated, customer: updated.customer, service: updated.service } }
          : { ...row, order: { ...updated, customer: updated.customer, service: updated.service } };
      }),
    );
    router.refresh();
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setProviderFilter("all");
  };

  const hasFilter = search.trim() !== "" || statusFilter !== "all" || providerFilter !== "all";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-admin-ink sm:text-[30px]">
          Pembayaran
        </h1>
        <p className="mt-1 text-[13px] text-admin-muted">
          Riwayat transaksi COD tunai dan QRIS Midtrans. Pelunasan QRIS terverifikasi otomatis lewat webhook.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={WalletCards}
          label="Total diterima"
          value={formatRupiah(summary.paidTotal)}
          note={`${summary.paidCount} transaksi lunas`}
        />
        <SummaryCard
          icon={Clock3}
          label="Menunggu pembayaran"
          value={formatRupiah(summary.unpaidTotal)}
          note={`${summary.unpaidCount} tagihan terbuka`}
          tone="warn"
        />
        <SummaryCard
          icon={QrCode}
          label="QRIS Midtrans"
          value={formatCompactRupiah(summary.qrisTotal)}
          note="Terverifikasi otomatis"
          tone="orange"
        />
        <SummaryCard
          icon={Banknote}
          label="COD Tunai"
          value={formatCompactRupiah(summary.codTotal)}
          note="Ditandai lunas oleh admin"
        />
      </div>

      {error ? (
        <div role="alert" className="rounded-2xl border border-admin-danger/25 bg-admin-danger/10 px-4 py-3 text-[13px] text-admin-danger">
          {error}
        </div>
      ) : null}

      <section className="admin-card overflow-hidden">
        <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-12">
          <div className="relative lg:col-span-6">
            <label htmlFor="payments-search" className="sr-only">
              Cari pembayaran
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted" aria-hidden="true" />
            <input
              id="payments-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari referensi, kode pesanan, atau nama pelanggan…"
              className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle pl-10 pr-4 text-[13px] text-admin-ink placeholder:text-admin-muted focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
            />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="payments-status" className="sr-only">
              Status pembayaran
            </label>
            <select
              id="payments-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3.5 text-[13px] font-medium text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none"
            >
              <option value="all">Semua status</option>
              <option value="paid">Lunas</option>
              <option value="unpaid">Belum Bayar</option>
              <option value="expired">Kedaluwarsa</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="payments-provider" className="sr-only">
              Metode pembayaran
            </label>
            <select
              id="payments-provider"
              value={providerFilter}
              onChange={(event) => setProviderFilter(event.target.value as ProviderFilter)}
              className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3.5 text-[13px] font-medium text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none"
            >
              <option value="all">Semua metode</option>
              <option value="midtrans">QRIS Midtrans</option>
              <option value="manual_cod">COD Tunai</option>
            </select>
          </div>
          <div className="flex items-center lg:col-span-2 lg:justify-end">
            {hasFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-admin-border bg-admin-surface px-4 text-[13px] font-semibold text-admin-ink-2 transition-colors hover:text-admin-danger lg:w-auto"
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
                Reset
              </button>
            ) : (
              <span className="text-[12px] text-admin-muted">Menampilkan {filtered.length} dari {rows.length} transaksi</span>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 border-t border-admin-border px-5 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-admin-subtle text-admin-muted">
              <WalletCards className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="font-display text-[17px] font-semibold text-admin-ink">Belum ada transaksi yang cocok</h2>
            <p className="max-w-sm text-[13px] leading-relaxed text-admin-muted">
              {hasFilter
                ? "Coba ubah filter status atau metode pembayaran."
                : "Transaksi akan muncul setelah pelanggan membayar COD atau tagihan QRIS dibuat."}
            </p>
            {hasFilter ? (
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
            <div className="hidden overflow-x-auto border-t border-admin-border md:block">
              <table className="w-full min-w-[920px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-admin-border bg-admin-subtle/60 text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
                    <th scope="col" className="px-6 py-3">Tanggal</th>
                    <th scope="col" className="px-4 py-3">Referensi</th>
                    <th scope="col" className="px-4 py-3">Pesanan</th>
                    <th scope="col" className="px-4 py-3">Metode</th>
                    <th scope="col" className="px-4 py-3">Nominal</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-6 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border">
                  {filtered.map((row) => {
                    const busy = loadingOrderId === row.order_id;
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-admin-subtle/60">
                        <td className="px-6 py-3.5 align-middle text-[12px] text-admin-ink-2">
                          <p className="font-medium text-admin-ink">{formatDateTimeId(row.paid_at ?? row.created_at ?? new Date().toISOString())}</p>
                          <p className="mt-0.5 text-[11px] text-admin-muted">{row.paid_at ? "Waktu lunas" : "Waktu dibuat"}</p>
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <p className="font-mono text-[12px] text-admin-ink-2">{row.reference_id ?? "-"}</p>
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          {row.order ? (
                            <div className="flex items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-admin-subtle text-[11px] font-bold text-admin-ink-2">
                                {initials(row.order.customer?.name ?? "?")}
                              </span>
                              <div className="min-w-0">
                                <p className="font-mono text-[12px] font-semibold text-admin-ink">{row.order.order_code}</p>
                                <p className="mt-0.5 truncate text-[12px] text-admin-muted">
                                  {row.order.customer?.name ?? "-"}
                                  {row.order.customer?.phone_number ? ` · ${displayPhoneNumber(row.order.customer.phone_number)}` : ""}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-[12px] text-admin-muted">Pesanan tidak ditemukan</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-admin-border bg-admin-subtle px-2.5 py-1 text-[11px] font-semibold text-admin-ink">
                            {row.provider === "midtrans" ? (
                              <QrCode className="h-3.5 w-3.5 text-[#F45D22]" aria-hidden="true" />
                            ) : (
                              <Banknote className="h-3.5 w-3.5 text-admin-muted" aria-hidden="true" />
                            )}
                            {row.provider === "midtrans" ? "QRIS" : "COD"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-middle font-semibold tabular-nums text-admin-ink">
                          {formatRupiah(row.amount)}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <PaymentStatusBadge status={row.status} />
                        </td>
                        <td className="px-6 py-3.5 text-right align-middle">
                          {row.order ? (
                            <button
                              type="button"
                              onClick={() => openOrder(row.order!.id)}
                              disabled={busy}
                              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-admin-border bg-admin-surface px-3.5 text-[12px] font-semibold text-admin-ink transition-colors hover:border-[#F45D22] hover:text-[#C2410C] disabled:opacity-60 dark:hover:text-[#FF9A6C]"
                            >
                              {busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                              Kelola
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-admin-border border-t border-admin-border md:hidden">
              {filtered.map((row) => {
                const busy = loadingOrderId === row.order_id;
                return (
                  <li key={row.id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-semibold text-admin-muted">{row.reference_id ?? "-"}</p>
                        <p className="mt-0.5 truncate text-[14px] font-semibold text-admin-ink">
                          {row.order?.customer?.name ?? "Pembayaran"}
                        </p>
                        <p className="mt-0.5 text-[12px] text-admin-muted">
                          {row.provider === "midtrans" ? "QRIS Midtrans" : "COD Tunai"} ·{" "}
                          {formatDateTimeId(row.paid_at ?? row.created_at ?? new Date().toISOString())}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-semibold tabular-nums text-admin-ink">{formatRupiah(row.amount)}</p>
                        <div className="mt-1">
                          <PaymentStatusBadge status={row.status} />
                        </div>
                      </div>
                    </div>
                    {row.order ? (
                      <button
                        type="button"
                        onClick={() => openOrder(row.order!.id)}
                        disabled={busy}
                        className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-admin-border bg-admin-surface px-4 text-[13px] font-semibold text-admin-ink disabled:opacity-60"
                      >
                        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                        Kelola pesanan {row.order.order_code}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <OrderDrawer order={selected} onClose={() => setSelected(null)} onUpdated={onUpdated} />
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  note,
  tone = "default",
}: {
  icon: typeof WalletCards;
  label: string;
  value: string;
  note: string;
  tone?: "default" | "warn" | "orange";
}) {
  return (
    <div
      className={cn(
        "admin-card flex flex-col gap-3 p-5",
        tone === "orange" && "border-transparent bg-[#F45D22] text-white shadow-[0_20px_40px_-24px_rgba(244,93,34,0.85)]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={cn("text-[12px] font-medium", tone === "orange" ? "text-white/85" : "text-admin-muted")}>{label}</p>
        <span
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl",
            tone === "orange" ? "bg-white/20 text-white" : tone === "warn" ? "bg-admin-warning/10 text-admin-warning" : "bg-admin-subtle text-admin-ink-2",
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p
        className={cn(
          "font-display font-bold leading-none tracking-[-0.02em] tabular-nums",
          value.length > 13 ? "text-[24px]" : "text-[28px]",
          tone === "orange" ? "text-white" : "text-admin-ink",
        )}
      >
        {value}
      </p>
      <p className={cn("inline-flex items-center gap-1.5 text-[12px]", tone === "orange" ? "text-white/80" : "text-admin-muted")}>
        {tone === "default" ? <CheckCircle2 className="h-3.5 w-3.5 text-admin-success" aria-hidden="true" /> : null}
        {tone === "warn" ? <Clock3 className="h-3.5 w-3.5 text-admin-warning" aria-hidden="true" /> : null}
        {note}
      </p>
    </div>
  );
}
