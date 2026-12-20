"use client";

import Link from "next/link";
import { ArrowUpRight, BarChart3, Download, TrendingUp } from "lucide-react";
import type { DashboardStats } from "@/lib/types";
import { ORDER_STATUSES } from "@/lib/types";
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  cn,
  formatNumber,
  formatRupiah,
} from "@/lib/utils";
import { RevenueChart } from "@/components/admin/RevenueChart";
import { TrendPill } from "@/components/admin/Badge";

interface ReportsClientProps {
  stats: DashboardStats;
  monthLabel: string;
}

const TONE_BAR: Record<string, string> = {
  danger: "bg-admin-danger",
  warning: "bg-admin-warning",
  info: "bg-[#0E76FD]",
  success: "bg-admin-success",
  primary: "bg-[#F45D22]",
  neutral: "bg-admin-muted",
};

export function ReportsClient({ stats, monthLabel }: ReportsClientProps) {
  const paidMonthOrders = Math.max(1, stats.monthOrders);
  const avgOrder = stats.monthRevenue / paidMonthOrders;
  const paidTotal = Math.max(1, stats.monthQris + stats.monthCod);
  const qrisShare = Math.round((stats.monthQris / paidTotal) * 100);
  const codShare = 100 - qrisShare;
  const totalStatus = Math.max(1, Object.values(stats.statusCounts).reduce((total, count) => total + count, 0));
  const totalRevenue7d = stats.revenueLast7Days.reduce((total, point) => total + point.total, 0);
  const totalOrders7d = stats.revenueLast7Days.reduce((total, point) => total + point.orders, 0);

  const exportCsv = () => {
    const header = ["tanggal", "hari", "pendapatan_qris", "pendapatan_cod", "total_pendapatan", "jumlah_pesanan"];
    const lines = stats.revenueLast7Days.map((point) =>
      [point.date, point.label, point.qris, point.cod, point.total, point.orders].join(","),
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `neatwash-pendapatan-7-hari.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-admin-ink sm:text-[30px]">
            Laporan
          </h1>
          <p className="mt-1 text-[13px] text-admin-muted">
            Ringkasan performa bisnis {monthLabel}: pendapatan, metode pembayaran, dan distribusi status pesanan.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-full border border-admin-border bg-admin-surface px-5 text-[13px] font-semibold text-admin-ink transition-colors hover:bg-admin-subtle"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Unduh CSV 7 hari
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ReportCard
          label="Pendapatan bulan ini"
          value={formatRupiah(stats.monthRevenue)}
          note={<TrendPill value={stats.monthRevenueChange} suffix="vs bulan lalu" />}
        />
        <ReportCard
          label="Pesanan bulan ini"
          value={formatNumber(stats.monthOrders)}
          note={<span className="text-admin-muted">{stats.statusCounts.completed} selesai · {stats.waitingPickup} menunggu jemput</span>}
        />
        <ReportCard
          label="Rata-rata nilai pesanan"
          value={formatRupiah(Math.round(avgOrder))}
          note={<span className="text-admin-muted">Dihitung dari pendapatan lunas</span>}
        />
        <ReportCard
          label="Belum tertagih"
          value={formatRupiah(stats.monthUnpaid)}
          note={<span className="text-admin-warning">{stats.unpaidCount} tagihan terbuka</span>}
          tone="warn"
        />
      </div>

      <section className="admin-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold text-admin-ink">Tren Pendapatan 7 Hari</h2>
            <p className="mt-0.5 text-[12px] text-admin-muted">
              Total {formatRupiah(totalRevenue7d)} dari {totalOrders7d} pesanan dalam sepekan terakhir
            </p>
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
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-admin-border text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
                <th scope="col" className="py-2.5 pr-4">Tanggal</th>
                <th scope="col" className="px-4 py-2.5 text-right">QRIS</th>
                <th scope="col" className="px-4 py-2.5 text-right">COD</th>
                <th scope="col" className="px-4 py-2.5 text-right">Total</th>
                <th scope="col" className="py-2.5 pl-4 text-right">Pesanan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-border">
              {stats.revenueLast7Days.map((point) => (
                <tr key={point.date}>
                  <td className="py-2.5 pr-4 text-admin-ink-2">{point.label}, {point.date}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-admin-ink-2">{formatRupiah(point.qris)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-admin-ink-2">{formatRupiah(point.cod)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-admin-ink">{formatRupiah(point.total)}</td>
                  <td className="py-2.5 pl-4 text-right tabular-nums text-admin-ink-2">{point.orders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="admin-card p-5 sm:p-6 xl:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-semibold text-admin-ink">Komposisi Pembayaran</h2>
              <p className="mt-0.5 text-[12px] text-admin-muted">Pesanan lunas {monthLabel}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-admin-subtle text-admin-ink-2">
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-admin-subtle" aria-hidden="true">
            <span className="h-full bg-[#F45D22]" style={{ width: `${qrisShare}%` }} />
            <span className="h-full bg-admin-charcoal" style={{ width: `${codShare}%` }} />
          </div>

          <dl className="mt-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <dt className="inline-flex items-center gap-2 text-[13px] text-admin-ink-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F45D22]" aria-hidden="true" />
                QRIS Midtrans
              </dt>
              <dd className="text-right">
                <span className="block font-semibold tabular-nums text-admin-ink">{formatRupiah(stats.monthQris)}</span>
                <span className="text-[11px] text-admin-muted">{qrisShare}% dari pendapatan</span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="inline-flex items-center gap-2 text-[13px] text-admin-ink-2">
                <span className="h-2.5 w-2.5 rounded-full bg-admin-charcoal" aria-hidden="true" />
                COD Tunai
              </dt>
              <dd className="text-right">
                <span className="block font-semibold tabular-nums text-admin-ink">{formatRupiah(stats.monthCod)}</span>
                <span className="text-[11px] text-admin-muted">{codShare}% dari pendapatan</span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-admin-border pt-3">
              <dt className="text-[13px] font-medium text-admin-ink-2">Belum dibayar</dt>
              <dd className="text-right">
                <span className="block font-semibold tabular-nums text-admin-warning">{formatRupiah(stats.monthUnpaid)}</span>
                <span className="text-[11px] text-admin-muted">{stats.unpaidCount} tagihan terbuka</span>
              </dd>
            </div>
          </dl>

          <div className="mt-5 rounded-2xl bg-admin-subtle p-4 text-[12px] leading-relaxed text-admin-muted">
            <p className="font-semibold text-admin-ink">Catatan operasional</p>
            <p className="mt-1">
              {stats.waitingPickup + stats.statusCounts.picked_up > 0
                ? `Ada ${stats.waitingPickup + stats.statusCounts.picked_up} pesanan yang perlu dijemput atau dikonfirmasi hari ini.`
                : "Tidak ada antrean penjemputan yang menunggu tindakan."}{" "}
              {stats.unpaidCount > 0
                ? `${stats.unpaidCount} pesanan belum lunas — buat tagihan QRIS atau tandai COD lunas dari halaman pesanan.`
                : "Semua pesanan sudah lunas."}
            </p>
            <Link
              href="/admin/orders?paymentStatus=unpaid"
              className="mt-2.5 inline-flex min-h-9 items-center gap-1.5 text-[12px] font-semibold text-[#C2410C] hover:underline dark:text-[#FF9A6C]"
            >
              Tinjau pesanan belum bayar
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="admin-card p-5 sm:p-6 xl:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-semibold text-admin-ink">Distribusi Status Pesanan</h2>
              <p className="mt-0.5 text-[12px] text-admin-muted">Seluruh {formatNumber(totalStatus)} pesanan di semua periode</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-admin-subtle text-admin-ink-2">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <ul className="mt-5 space-y-4">
            {ORDER_STATUSES.map((status) => {
              const count = stats.statusCounts[status] ?? 0;
              const percent = Math.round((count / totalStatus) * 100);
              const tone = ORDER_STATUS_TONE[status];
              return (
                <li key={status}>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <Link
                      href={`/admin/orders?status=${status}`}
                      className="inline-flex min-h-8 items-center gap-2 font-medium text-admin-ink-2 transition-colors hover:text-admin-ink"
                    >
                      <span className={cn("h-2 w-2 rounded-full", TONE_BAR[tone])} aria-hidden="true" />
                      {ORDER_STATUS_LABEL[status]}
                    </Link>
                    <span className="shrink-0 tabular-nums text-admin-muted">
                      <span className="font-semibold text-admin-ink">{count}</span> pesanan · {percent}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-admin-subtle" aria-hidden="true">
                    <span
                      className={cn("block h-full rounded-full", TONE_BAR[tone])}
                      style={{ width: `${count > 0 ? Math.max(3, percent) : 0}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function ReportCard({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: string;
  note: React.ReactNode;
  tone?: "default" | "warn";
}) {
  return (
    <div className="admin-card flex flex-col gap-2 p-5">
      <p className="text-[12px] font-medium text-admin-muted">{label}</p>
      <p
        className={cn(
          "font-display font-bold leading-none tracking-[-0.02em] tabular-nums",
          value.length > 13 ? "text-[24px]" : "text-[28px]",
          tone === "warn" ? "text-admin-warning" : "text-admin-ink",
        )}
      >
        {value}
      </p>
      <div className="text-[12px]">{note}</div>
    </div>
  );
}
