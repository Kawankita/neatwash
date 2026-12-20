"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DailyRevenuePoint } from "@/lib/types";
import { formatCompactRupiah, formatRupiah } from "@/lib/utils";

interface TooltipPayloadItem {
  dataKey?: string | number;
  value?: number | string;
  payload?: DailyRevenuePoint;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${point.date}T00:00:00Z`));

  return (
    <div className="rounded-2xl border border-admin-border bg-admin-surface px-3.5 py-3 text-[12px] shadow-xl">
      <p className="font-semibold text-admin-ink">{dateLabel}</p>
      <p className="mt-0.5 text-[11px] text-admin-muted">{point.orders} pesanan dibuat</p>
      <div className="mt-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-6">
          <span className="inline-flex items-center gap-1.5 text-admin-ink-2">
            <span className="h-2 w-2 rounded-full bg-[#F45D22]" aria-hidden="true" />
            QRIS
          </span>
          <span className="font-semibold tabular-nums text-admin-ink">{formatRupiah(point.qris)}</span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="inline-flex items-center gap-1.5 text-admin-ink-2">
            <span className="h-2 w-2 rounded-full bg-admin-charcoal" aria-hidden="true" />
            COD
          </span>
          <span className="font-semibold tabular-nums text-admin-ink">{formatRupiah(point.cod)}</span>
        </div>
        <div className="flex items-center justify-between gap-6 border-t border-admin-border pt-1.5">
          <span className="text-admin-ink-2">Total</span>
          <span className="font-bold tabular-nums text-admin-ink">{formatRupiah(point.total)}</span>
        </div>
      </div>
    </div>
  );
}

export function RevenueChart({ data }: { data: DailyRevenuePoint[] }) {
  const hasRevenue = data.some((point) => point.total > 0);

  return (
    <div className="relative h-[248px] w-full sm:h-[276px]">
      {!hasRevenue ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-admin-border bg-admin-subtle/60 text-center">
          <p className="text-[13px] font-semibold text-admin-ink">Belum ada pendapatan tercatat</p>
          <p className="text-[12px] text-admin-muted">Grafik akan terisi setelah pembayaran lunas masuk.</p>
        </div>
      ) : null}
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -14, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="4 6" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-tick)", fontSize: 12, fontWeight: 500 }}
            dy={10}
            interval={0}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
            width={58}
            tickFormatter={(value: number) => formatCompactRupiah(value)}
          />
          <Tooltip
            cursor={{ fill: "var(--admin-subtle)", radius: 10 }}
            content={<ChartTooltip />}
            wrapperStyle={{ outline: "none" }}
          />
          <Bar dataKey="qris" name="QRIS" stackId="revenue" fill="#F45D22" radius={[0, 0, 6, 6]} maxBarSize={38} />
          <Bar dataKey="cod" name="COD" stackId="revenue" fill="var(--admin-charcoal)" radius={[6, 6, 0, 0]} maxBarSize={38} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
