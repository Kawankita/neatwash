import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, PAYMENT_STATUS_LABEL, cn } from "@/lib/utils";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/types";

const TONE_TEXT: Record<string, string> = {
  danger: "text-admin-danger",
  warning: "text-admin-warning",
  info: "text-[#0E76FD] dark:text-[#6BB0FF]",
  success: "text-admin-success",
  primary: "text-[#C2410C] dark:text-[#FF9A6C]",
  neutral: "text-admin-muted",
};

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const tone = ORDER_STATUS_TONE[status];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium", TONE_TEXT[tone], className)}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}

const PAYMENT_TONE: Record<PaymentStatus, string> = {
  paid: "border-admin-success/25 bg-admin-success/10 text-admin-success",
  unpaid: "border-admin-warning/25 bg-admin-warning/10 text-admin-warning",
  expired: "border-admin-danger/25 bg-admin-danger/10 text-admin-danger",
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        PAYMENT_TONE[status],
      )}
    >
      {PAYMENT_STATUS_LABEL[status]}
    </span>
  );
}

export function MethodBadge({ method }: { method: PaymentMethod }) {
  return (
    <span className="inline-flex items-center rounded-full border border-admin-border bg-admin-subtle px-2.5 py-0.5 text-[11px] font-semibold text-admin-ink">
      {method}
    </span>
  );
}

export function TrendPill({
  value,
  suffix = "dibanding kemarin",
  inverted = false,
}: {
  value: number;
  suffix?: string;
  inverted?: boolean;
}) {
  const positive = value >= 0;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-[12px]">
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular-nums",
          inverted
            ? "bg-white/20 text-white"
            : positive
              ? "bg-admin-success/10 text-admin-success"
              : "bg-admin-danger/10 text-admin-danger",
        )}
      >
        {positive ? "↑" : "↓"} {Math.abs(value).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%
      </span>
      <span className={inverted ? "text-white/80" : "text-admin-muted"}>{suffix}</span>
    </span>
  );
}
