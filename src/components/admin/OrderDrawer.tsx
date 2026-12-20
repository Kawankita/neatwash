"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  History,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  QrCode,
  RefreshCw,
  Scale,
  Truck,
  User,
  X,
} from "lucide-react";
import type { Order, OrderStatus } from "@/lib/types";
import { ORDER_STATUSES } from "@/lib/types";
import {
  NEXT_STATUS,
  ORDER_STATUS_LABEL,
  cn,
  displayPhoneNumber,
  formatDateTimeId,
  formatNumber,
  formatRupiah,
  formatShortDateTimeId,
} from "@/lib/utils";
import { OrderStatusBadge, PaymentStatusBadge, MethodBadge } from "@/components/admin/Badge";
import { useLivePolling } from "@/hooks/use-live-polling";
import { orderSnapshot } from "@/lib/order-snapshot";

interface QrisState {
  qr_data_url: string;
  reference_id: string | null;
  amount: number;
  qris_url: string | null;
  is_demo: boolean;
}

interface OrderDrawerProps {
  order: Order | null;
  onClose: () => void;
  onUpdated: (order: Order) => void;
}

const NEXT_ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  pending_confirmation: "Konfirmasi & Jadwalkan Jemput",
  pickup_scheduled: "Tandai Sudah Dijemput",
  picked_up: "Konfirmasi Berat & Timbang",
  weighed: "Mulai Proses Cuci",
  awaiting_payment: "Lanjut Proses Cuci",
  in_process: "Serahkan ke Kurir (Diantar)",
  delivering: "Selesaikan Pesanan",
};

const COURIERS = ["Rizky Maulana", "Dedi Kurniawan", "Agus Setiawan", "Fajar Nugroho", "Bayu Prakoso"];

export function OrderDrawer({ order, onClose, onUpdated }: OrderDrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousOrderRef = useRef<Order | null>(null);
  const localOrderRef = useRef<Order | null>(order);
  const [localOrder, setLocalOrder] = useState<Order | null>(order);
  const [status, setStatus] = useState<OrderStatus>("pending_confirmation");
  const [actualQty, setActualQty] = useState("");
  const [courier, setCourier] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [qris, setQris] = useState<QrisState | null>(null);
  const [qrisLoading, setQrisLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Sync when a different order is opened; for live refreshes of the same
  // order, update the data while preserving any unsaved form edits.
  useEffect(() => {
    if (!order) {
      previousOrderRef.current = null;
      localOrderRef.current = null;
      setLocalOrder(null);
      return;
    }
    const previous = previousOrderRef.current;
    const isDifferentOrder = !previous || previous.id !== order.id;
    previousOrderRef.current = order;
    localOrderRef.current = order;
    setLocalOrder(order);

    if (isDifferentOrder) {
      setStatus(order.order_status);
      setActualQty(order.actual_qty !== null ? String(order.actual_qty) : "");
      setCourier("");
      setFeedback(null);
      setQris(null);
      setCopied(false);
      return;
    }

    if (previous.order_status !== order.order_status) {
      setStatus((current) => (current === previous.order_status ? order.order_status : current));
    }
    if (previous.actual_qty !== order.actual_qty) {
      const previousQty = previous.actual_qty !== null ? String(previous.actual_qty) : "";
      setActualQty((current) =>
        current === previousQty ? (order.actual_qty !== null ? String(order.actual_qty) : "") : current,
      );
    }
    if (previous.payment_status !== "paid" && order.payment_status === "paid") {
      setQris(null);
    }
  }, [order]);

  const open = Boolean(order);

  const loadExistingQris = useCallback(async (target: Order) => {
    if (target.payment_method !== "QRIS" || target.payment_status === "paid") {
      setQris(null);
      return;
    }
    setQrisLoading(true);
    try {
      const response = await fetch(`/api/payments/qris?order_id=${encodeURIComponent(target.id)}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        setQris(null);
        return;
      }
      const payload = (await response.json()) as { data?: QrisState };
      setQris(payload.data ?? null);
    } catch {
      setQris(null);
    } finally {
      setQrisLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!order) return;
    void loadExistingQris(order);
    // Only re-run when the selected order id or payment status changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, order?.payment_status, order?.payment_method, loadExistingQris]);

  // Live-sync the open drawer (payment/status/weight changes made by webhooks or
  // other admins) without closing it or resetting unsaved form fields.
  const liveOrderId = order?.id ?? null;
  const syncOrder = useCallback(async () => {
    if (!liveOrderId) return;
    try {
      const response = await fetch(`/api/admin/orders/${liveOrderId}`, { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json().catch(() => null)) as { data?: Order } | null;
      const fresh = payload?.data;
      const current = localOrderRef.current;
      if (!fresh || !current || fresh.id !== current.id) return;
      // Ignore a stale response that was requested before a newer mutation.
      if (fresh.updated_at && current.updated_at && fresh.updated_at < current.updated_at) return;
      if (orderSnapshot(fresh) === orderSnapshot(current)) return;
      onUpdated(fresh);
    } catch {
      // Transient network errors are retried on the next tick.
    }
  }, [liveOrderId, onUpdated]);

  useLivePolling(syncOrder, { enabled: open, intervalMs: 5000 });

  // Focus management, Escape to close, scroll lock.
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = window.setTimeout(() => closeRef.current?.focus(), 30);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!order || !localOrder) return null;

  const current = localOrder;
  const service = current.service;
  const unit = service?.unit ?? "kg";
  const pricePerUnit = service?.price_per_unit ?? 0;
  const estimatedTotal = Math.round(current.estimated_qty * pricePerUnit);
  const parsedActual = actualQty.trim() === "" ? null : Number.parseFloat(actualQty);
  const validActual = parsedActual !== null && Number.isFinite(parsedActual) && parsedActual > 0 && parsedActual <= 500;
  const previewTotal = validActual ? Math.round(parsedActual * pricePerUnit) : current.total_amount;
  const actualChanged = validActual && parsedActual !== current.actual_qty;
  const statusChanged = status !== current.order_status;
  const hasChanges = actualChanged || statusChanged || courier.trim().length > 0;

  const notify = (type: "success" | "error", text: string) => setFeedback({ type, text });

  const applyUpdate = (updated: Order) => {
    localOrderRef.current = updated;
    setLocalOrder(updated);
    setStatus(updated.order_status);
    setActualQty(updated.actual_qty !== null ? String(updated.actual_qty) : "");
    setCourier("");
    onUpdated(updated);
  };

  const requestJson = async (input: string, init: RequestInit): Promise<{ data?: Order; error?: string }> => {
    try {
      const response = await fetch(input, init);
      const payload = (await response.json().catch(() => null)) as { data?: Order; error?: string } | null;
      if (!response.ok) return { error: payload?.error ?? "Terjadi kesalahan. Coba lagi." };
      return { data: payload?.data };
    } catch {
      return { error: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi." };
    }
  };

  const patchOrder = async (payload: Record<string, unknown>, successText: string) => {
    const result = await requestJson(`/api/admin/orders/${current.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (result.error || !result.data) {
      notify("error", result.error ?? "Gagal memperbarui pesanan.");
      return false;
    }
    applyUpdate(result.data);
    notify("success", successText);
    return true;
  };

  const saveChanges = async () => {
    if (!hasChanges) {
      notify("error", "Belum ada perubahan untuk disimpan.");
      return;
    }
    if (actualQty.trim() !== "" && !validActual) {
      notify("error", "Berat / jumlah aktual harus berupa angka antara 0,01 dan 500.");
      return;
    }
    const payload: Record<string, unknown> = {};
    if (statusChanged) payload.order_status = status;
    if (actualChanged) payload.actual_qty = parsedActual;
    if (courier.trim()) payload.courier_name = courier.trim();
    setBusy("save");
    setFeedback(null);
    const ok = await patchOrder(payload, "Perubahan pesanan tersimpan.");
    setBusy(null);
    if (!ok) return;
    if (actualChanged) notify("success", `Tersimpan. Total tagihan akhir diperbarui menjadi ${formatRupiah(previewTotal)}.`);
  };

  const goNext = async () => {
    const next = NEXT_STATUS[current.order_status];
    if (!next) return;

    // Weighing step: require / confirm actual weight before moving on.
    if (current.order_status === "picked_up") {
      if (actualQty.trim() !== "" && !validActual) {
        notify("error", "Berat / jumlah aktual harus berupa angka antara 0,01 dan 500.");
        return;
      }
      const payload: Record<string, unknown> = { order_status: "weighed" };
      if (validActual && parsedActual !== current.actual_qty) payload.actual_qty = parsedActual;
      if (courier.trim()) payload.courier_name = courier.trim();
      setBusy("next");
      setFeedback(null);
      const ok = await patchOrder(payload, "Berat aktual tercatat. Pesanan siap diproses.");
      setBusy(null);
      if (ok) notify("success", "Berat aktual tercatat. Pesanan siap diproses.");
      return;
    }

    // QRIS unpaid after weighing: the primary action is to issue the QRIS bill.
    if (
      current.order_status === "weighed" &&
      current.payment_method === "QRIS" &&
      current.payment_status !== "paid"
    ) {
      await generateQris();
      return;
    }

    setBusy("next");
    setFeedback(null);
    const ok = await patchOrder({ order_status: next }, `Status diperbarui menjadi ${ORDER_STATUS_LABEL[next]}.`);
    setBusy(null);
    if (ok) notify("success", `Status diperbarui menjadi ${ORDER_STATUS_LABEL[next]}.`);
  };

  const generateQris = async () => {
    setBusy("qris");
    setFeedback(null);
    try {
      const response = await fetch("/api/payments/qris", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: current.id }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { data?: QrisState & { whatsapp?: { sent: boolean } }; error?: string }
        | null;
      if (!response.ok || !payload?.data) {
        notify("error", payload?.error ?? "Gagal membuat tagihan QRIS.");
        return;
      }
      setQris({
        qr_data_url: payload.data.qr_data_url,
        reference_id: payload.data.reference_id,
        amount: payload.data.amount,
        qris_url: payload.data.qris_url,
        is_demo: payload.data.is_demo,
      });
      // Refresh the order so status / payments stay in sync.
      const refreshed = await requestJson(`/api/admin/orders/${current.id}`, { cache: "no-store" });
      if (refreshed.data) applyUpdate(refreshed.data);
      notify(
        "success",
        payload.data.is_demo
          ? "Tagihan QRIS demo dibuat. Gunakan tombol simulasi untuk menguji pelunasan."
          : "Tagihan QRIS dibuat dan dikirim ke WhatsApp pelanggan.",
      );
    } catch {
      notify("error", "Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  const markCodPaid = async () => {
    setBusy("cod");
    setFeedback(null);
    const result = await requestJson(`/api/admin/orders/${current.id}/cod-paid`, { method: "POST" });
    setBusy(null);
    if (result.error || !result.data) {
      notify("error", result.error ?? "Gagal menandai pembayaran COD.");
      return;
    }
    applyUpdate(result.data);
    notify("success", "Pembayaran COD ditandai lunas.");
  };

  const simulateQrisPaid = async () => {
    setBusy("simulate");
    setFeedback(null);
    const result = await requestJson(`/api/admin/orders/${current.id}/qris-simulate`, { method: "POST" });
    setBusy(null);
    if (result.error || !result.data) {
      notify("error", result.error ?? "Gagal menyimulasikan pembayaran QRIS.");
      return;
    }
    applyUpdate(result.data);
    setQris(null);
    notify("success", "Simulasi pembayaran QRIS berhasil. Pesanan otomatis masuk proses cuci.");
  };

  const syncQris = async () => {
    setBusy("sync");
    setFeedback(null);
    const result = await requestJson(`/api/admin/orders/${current.id}/qris-sync`, {
      method: "POST",
    });
    setBusy(null);
    if (result.error || !result.data) {
      notify("error", result.error ?? "Gagal menyinkronkan status pembayaran QRIS.");
      return;
    }
    applyUpdate(result.data);
    if (result.data.payment_status === "paid") {
      setQris(null);
      notify("success", "Pembayaran QRIS terverifikasi di Midtrans. Status pembayaran diperbarui menjadi lunas.");
    } else {
      notify("success", "Belum ada pembayaran baru dari Midtrans untuk pesanan ini.");
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(current.order_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard can be unavailable (http/permissions); silently ignore.
    }
  };

  const nextStatus = NEXT_STATUS[current.order_status];
  const isTerminal = current.order_status === "completed" || current.order_status === "cancelled";
  const awaitingQrisBill =
    current.order_status === "weighed" && current.payment_method === "QRIS" && current.payment_status !== "paid";
  const primaryLabel = awaitingQrisBill ? "Buat & Kirim Tagihan QRIS" : nextStatus ? NEXT_ACTION_LABEL[current.order_status] : null;
  const isQrisPaid = current.payment_method === "QRIS" && current.payment_status === "paid";
  const hasPendingQris = (current.payments ?? []).some(
    (payment) => payment.provider === "midtrans" && payment.status === "unpaid",
  );

  return (
    <div className="fixed inset-0 z-[65] flex justify-end font-admin" role="presentation">
      <button
        type="button"
        aria-label="Tutup detail pesanan"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/45 backdrop-blur-[2px]"
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Detail pesanan ${current.order_code}`}
        className="relative z-10 flex h-full w-full max-w-[540px] animate-sheet-in flex-col overflow-hidden bg-admin-canvas text-admin-ink shadow-2xl"
      >
        {/* Header */}
        <div className="shrink-0 border-b border-admin-border bg-admin-surface px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyCode}
                  className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-admin-subtle px-2.5 font-mono text-[12px] font-semibold tracking-wide text-admin-ink-2 transition-colors hover:text-admin-ink"
                  title="Salin kode pesanan"
                >
                  {current.order_code}
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-admin-success" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <span className="sr-only" role="status" aria-live="polite">
                  {copied ? "Kode pesanan disalin" : ""}
                </span>
              </div>
              <h2 className="mt-2 truncate font-display text-[22px] font-bold leading-tight text-admin-ink">
                {current.customer?.name ?? "Pelanggan"}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-admin-ink-2">
                {current.customer?.phone_number ? (
                  <a
                    href={`https://wa.me/${current.customer.phone_number}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[#C2410C]"
                  >
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    {displayPhoneNumber(current.customer.phone_number)}
                  </a>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Jemput {formatShortDateTimeId(current.pickup_schedule)}
                </span>
              </div>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup panel detail"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-admin-subtle text-admin-ink-2 transition-colors hover:bg-admin-border/60 hover:text-admin-ink"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={current.order_status} className="rounded-full border border-admin-border bg-admin-surface px-3 py-1" />
            <MethodBadge method={current.payment_method} />
            <PaymentStatusBadge status={current.payment_status} />
          </div>

          {primaryLabel && nextStatus ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={goNext}
                disabled={busy !== null}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#F45D22] px-5 text-[13px] font-semibold text-white shadow-[0_12px_24px_-14px_rgba(244,93,34,0.9)] transition-all hover:brightness-95 active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
              >
                {busy === "next" || busy === "qris" ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : awaitingQrisBill ? (
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
                {primaryLabel}
              </button>
              {current.payment_method === "COD" && current.payment_status !== "paid" && current.order_status !== "cancelled" ? (
                <button
                  type="button"
                  onClick={markCodPaid}
                  disabled={busy !== null}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-admin-success/30 bg-admin-success/10 px-4 text-[13px] font-semibold text-admin-success transition-colors hover:bg-admin-success/15 disabled:opacity-60"
                >
                  {busy === "cod" ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Banknote className="h-4 w-4" aria-hidden="true" />
                  )}
                  Tandai COD Lunas
                </button>
              ) : null}
            </div>
          ) : null}

          {current.payment_method === "QRIS" &&
          current.payment_status !== "paid" &&
          current.order_status !== "cancelled" &&
          !awaitingQrisBill ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={generateQris}
                disabled={busy !== null}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-admin-border bg-admin-surface px-4 text-[13px] font-semibold text-admin-ink transition-colors hover:bg-admin-subtle disabled:opacity-60"
              >
                {busy === "qris" ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                )}
                {hasPendingQris ? "Buat Ulang Tagihan QRIS" : "Buat Tagihan QRIS"}
              </button>
              {qris?.is_demo && hasPendingQris ? (
                <button
                  type="button"
                  onClick={simulateQrisPaid}
                  disabled={busy !== null}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-admin-success/30 bg-admin-success/10 px-4 text-[13px] font-semibold text-admin-success transition-colors hover:bg-admin-success/15 disabled:opacity-60"
                >
                  {busy === "simulate" ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  Simulasi Lunas (Demo)
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
          {feedback ? (
            <div
              role={feedback.type === "error" ? "alert" : "status"}
              className={cn(
                "flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-[13px] leading-relaxed",
                feedback.type === "success"
                  ? "border-admin-success/25 bg-admin-success/10 text-admin-success"
                  : "border-admin-danger/25 bg-admin-danger/10 text-admin-danger",
              )}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          ) : null}

          {/* Service + customer */}
          <section className="admin-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFE9DF] text-[#C2410C] dark:bg-[#F45D22]/15 dark:text-[#FF9A6C]">
                  <Package className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-[14px] font-semibold text-admin-ink">{service?.name ?? "Layanan"}</h3>
                  <p className="mt-0.5 text-[12px] text-admin-muted">
                    Estimasi {formatNumber(current.estimated_qty)} {unit}
                    {service ? ` · ${formatRupiah(service.price_per_unit)}/${unit}` : ""}
                    {service ? ` · ${service.duration_hours} jam` : ""}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium uppercase tracking-wide text-admin-muted">Total tagihan</p>
                <p className="mt-0.5 font-display text-[20px] font-bold tabular-nums text-admin-ink" aria-live="polite">
                  {formatRupiah(previewTotal)}
                </p>
              </div>
            </div>

            <dl className="mt-4 grid gap-3 border-t border-admin-border pt-4 text-[13px] sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Alamat penjemputan
                </dt>
                <dd className="mt-1 leading-relaxed text-admin-ink-2">{current.pickup_address}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" /> Jadwal jemput
                </dt>
                <dd className="mt-1 font-medium text-admin-ink-2">{formatDateTimeId(current.pickup_schedule)}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
                  <User className="h-3.5 w-3.5" aria-hidden="true" /> Dibuat
                </dt>
                <dd className="mt-1 font-medium text-admin-ink-2">{formatDateTimeId(current.created_at)}</dd>
              </div>
              {current.notes ? (
                <div className="sm:col-span-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-admin-muted">Catatan pelanggan</dt>
                  <dd className="mt-1 rounded-xl bg-admin-subtle px-3 py-2 leading-relaxed text-admin-ink-2">
                    {current.notes}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          {/* Weight + workflow */}
          <section className="admin-card p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-[#F45D22]" aria-hidden="true" />
              <h3 className="text-[14px] font-semibold text-admin-ink">Berat / jumlah aktual</h3>
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-admin-muted">
              Timbang cucian saat dijemput. Total tagihan akhir otomatis dihitung ulang dari harga layanan.
            </p>

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label htmlFor="drawer-actual-qty" className="text-[12px] font-semibold text-admin-ink-2">
                  {current.order_status === "picked_up" ? "Masukkan hasil timbangan" : "Jumlah aktual"} ({unit})
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="drawer-actual-qty"
                    type="number"
                    inputMode="decimal"
                    min={current.order_status === "picked_up" ? 0.1 : 0.01}
                    max={500}
                    step={unit === "kg" ? 0.1 : 1}
                    value={actualQty}
                    onChange={(event) => setActualQty(event.target.value)}
                    placeholder={`Estimasi ${formatNumber(current.estimated_qty)} ${unit}`}
                    className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3.5 pr-12 text-[14px] font-semibold tabular-nums text-admin-ink transition-colors placeholder:font-normal placeholder:text-admin-muted focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-admin-muted">
                    {unit}
                  </span>
                </div>
              </div>
              <div className="rounded-2xl bg-admin-subtle px-4 py-2.5 sm:w-[180px]">
                <p className="text-[11px] font-medium text-admin-muted">Total akhir</p>
                <p className="font-display text-[18px] font-bold tabular-nums text-admin-ink">{formatRupiah(previewTotal)}</p>
                {actualChanged ? (
                  <p className="text-[11px] font-medium text-[#C2410C] dark:text-[#FF9A6C]">
                    Sebelumnya {formatRupiah(current.total_amount)}
                  </p>
                ) : (
                  <p className="text-[11px] text-admin-muted">
                    {formatNumber(current.actual_qty ?? current.estimated_qty)} {unit} × {formatRupiah(pricePerUnit)}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 grid gap-3 border-t border-admin-border pt-4 sm:grid-cols-2">
              <div>
                <label htmlFor="drawer-status" className="text-[12px] font-semibold text-admin-ink-2">
                  Status pesanan
                </label>
                <select
                  id="drawer-status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as OrderStatus)}
                  className="mt-1.5 h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3.5 text-[13px] font-medium text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
                >
                  {ORDER_STATUSES.map((option) => (
                    <option key={option} value={option}>
                      {ORDER_STATUS_LABEL[option]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="drawer-courier" className="text-[12px] font-semibold text-admin-ink-2">
                  Tugaskan kurir <span className="font-normal text-admin-muted">(opsional)</span>
                </label>
                <div className="relative mt-1.5">
                  <Truck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted" aria-hidden="true" />
                  <input
                    id="drawer-courier"
                    list="neatwash-couriers"
                    value={courier}
                    onChange={(event) => setCourier(event.target.value)}
                    maxLength={80}
                    placeholder="Nama kurir"
                    className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle pl-10 pr-3.5 text-[13px] text-admin-ink placeholder:text-admin-muted focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
                  />
                  <datalist id="neatwash-couriers">
                    {COURIERS.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] leading-relaxed text-admin-muted">
                Setiap perubahan tercatat di audit log beserta nama admin.
              </p>
              <button
                type="button"
                onClick={saveChanges}
                disabled={busy !== null || !hasChanges}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-admin-charcoal px-5 text-[13px] font-semibold text-admin-on-charcoal transition-all hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy === "save" ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                Simpan Perubahan
              </button>
            </div>
          </section>

          {/* Payment / QRIS */}
          <section className="admin-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#F45D22]" aria-hidden="true" />
                <h3 className="text-[14px] font-semibold text-admin-ink">Pembayaran</h3>
              </div>
              <div className="flex items-center gap-2">
                <MethodBadge method={current.payment_method} />
                <PaymentStatusBadge status={current.payment_status} />
              </div>
            </div>

            {current.payment_method === "QRIS" && current.payment_status !== "paid" ? (
              <div className="mt-3.5">
                {qrisLoading ? (
                  <div className="flex items-center gap-2 rounded-2xl bg-admin-subtle px-4 py-3 text-[12px] text-admin-muted">
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Memeriksa tagihan QRIS aktif…
                  </div>
                ) : qris ? (
                  <div className="rounded-2xl border border-admin-border bg-admin-subtle p-4">
                    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qris.qr_data_url}
                        alt={`Kode QRIS untuk pesanan ${current.order_code}`}
                        width={168}
                        height={168}
                        className="h-[168px] w-[168px] shrink-0 rounded-2xl border border-admin-border bg-white p-2"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-semibold text-admin-ink">
                          {qris.is_demo ? "QRIS Mode Demo" : "QRIS Midtrans"}
                        </p>
                        <p className="mt-1 text-[12px] leading-relaxed text-admin-muted">
                          {qris.is_demo
                            ? "Belum terhubung ke Midtrans. QR ini hanya untuk pengujian lokal."
                            : "Minta pelanggan memindai QR ini. Status lunas masuk otomatis lewat webhook Midtrans; jika belum berubah, klik Cek Status Pembayaran di Midtrans."}
                        </p>
                        <dl className="mt-2.5 space-y-1 text-[12px]">
                          <div className="flex justify-between gap-3">
                            <dt className="text-admin-muted">Nominal</dt>
                            <dd className="font-semibold tabular-nums text-admin-ink">{formatRupiah(qris.amount)}</dd>
                          </div>
                          {qris.reference_id ? (
                            <div className="flex justify-between gap-3">
                              <dt className="text-admin-muted">Referensi</dt>
                              <dd className="truncate font-mono text-[11px] text-admin-ink-2">{qris.reference_id}</dd>
                            </div>
                          ) : null}
                        </dl>
                        {qris.qris_url ? (
                          <a
                            href={qris.qris_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex min-h-9 items-center text-[12px] font-semibold text-[#C2410C] hover:underline dark:text-[#FF9A6C]"
                          >
                            Buka halaman pembayaran
                          </a>
                        ) : null}
                      </div>
                    </div>
                    {qris.is_demo ? (
                      <button
                        type="button"
                        onClick={simulateQrisPaid}
                        disabled={busy !== null}
                        className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-admin-success/30 bg-admin-success/10 px-4 text-[13px] font-semibold text-admin-success transition-colors hover:bg-admin-success/15 disabled:opacity-60"
                      >
                        {busy === "simulate" ? (
                          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        )}
                        Simulasi Pembayaran Lunas (Demo)
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={generateQris}
                    disabled={busy !== null}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-admin-border bg-admin-subtle px-4 text-[13px] font-semibold text-admin-ink-2 transition-colors hover:border-[#F45D22] hover:text-admin-ink disabled:opacity-60"
                  >
                    {busy === "qris" ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                    )}
                    Buat &amp; kirim tagihan QRIS ke pelanggan
                  </button>
                )}
                <button
                  type="button"
                  onClick={syncQris}
                  disabled={busy !== null}
                  className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-admin-border bg-admin-surface px-4 text-[12px] font-semibold text-admin-ink-2 transition-colors hover:bg-admin-subtle disabled:opacity-60"
                >
                  {busy === "sync" ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Cek Status Pembayaran di Midtrans
                </button>
              </div>
            ) : current.payment_method === "QRIS" && isQrisPaid ? (
              <p className="mt-3 flex items-start gap-2 rounded-2xl bg-admin-success/10 px-4 py-3 text-[12px] leading-relaxed text-admin-success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Pembayaran QRIS sudah terverifikasi. Tagihan dianggap lunas.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-admin-subtle px-4 py-3">
                <p className="text-[12px] leading-relaxed text-admin-muted">
                  {current.payment_status === "paid"
                    ? "Pembayaran tunai (COD) sudah diterima."
                    : "Tandai lunas setelah pelanggan membayar tunai kepada kurir."}
                </p>
                {current.payment_status !== "paid" && current.order_status !== "cancelled" ? (
                  <button
                    type="button"
                    onClick={markCodPaid}
                    disabled={busy !== null}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-admin-success/10 px-4 text-[13px] font-semibold text-admin-success transition-colors hover:bg-admin-success/15 disabled:opacity-60"
                  >
                    {busy === "cod" ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Banknote className="h-4 w-4" aria-hidden="true" />
                    )}
                    Tandai Lunas
                  </button>
                ) : null}
              </div>
            )}

            {(current.payments ?? []).length > 0 ? (
              <ul className="mt-3 space-y-2">
                {(current.payments ?? []).map((payment) => (
                  <li
                    key={payment.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-admin-border px-3.5 py-2.5 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-admin-ink">
                        {payment.provider === "midtrans" ? "Midtrans QRIS" : "COD Tunai"}
                        <span className="ml-2 font-mono text-[11px] font-normal text-admin-muted">
                          {payment.reference_id ?? "-"}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-admin-muted">
                        {formatDateTimeId(payment.paid_at ?? payment.created_at ?? current.created_at)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums text-admin-ink">{formatRupiah(payment.amount)}</p>
                      <PaymentStatusBadge status={payment.status} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {/* Audit log */}
          <section className="admin-card p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#F45D22]" aria-hidden="true" />
              <h3 className="text-[14px] font-semibold text-admin-ink">Audit log</h3>
              <span className="ml-auto rounded-full bg-admin-subtle px-2.5 py-0.5 text-[11px] font-semibold text-admin-muted">
                {(current.audit_logs ?? []).length} aktivitas
              </span>
            </div>

            {(current.audit_logs ?? []).length === 0 ? (
              <p className="mt-3 rounded-xl bg-admin-subtle px-4 py-3 text-[12px] text-admin-muted">
                Belum ada aktivitas tercatat untuk pesanan ini.
              </p>
            ) : (
              <ol className="mt-4 space-y-0">
                {(current.audit_logs ?? []).map((log, index, list) => (
                  <li key={log.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < list.length - 1 ? (
                      <span aria-hidden="true" className="absolute left-[11px] top-6 h-[calc(100%-1rem)] w-px bg-admin-border" />
                    ) : null}
                    <span className="relative z-10 mt-0.5 flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full border border-admin-border bg-admin-surface">
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          index === 0 ? "bg-[#F45D22]" : "bg-admin-muted/50",
                        )}
                        aria-hidden="true"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium leading-snug text-admin-ink">{log.action}</p>
                      {log.old_value || log.new_value ? (
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-admin-muted">
                          {log.old_value && log.old_value !== log.new_value ? (
                            <span className="max-w-full break-words rounded-md bg-admin-subtle px-1.5 py-0.5 line-through decoration-admin-muted/60">
                              {formatAuditValue(log.old_value)}
                            </span>
                          ) : null}
                          {log.old_value && log.new_value && log.old_value !== log.new_value ? (
                            <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : null}
                          {log.new_value ? (
                            <span className="max-w-full break-words rounded-md bg-[#FFE9DF] px-1.5 py-0.5 font-medium text-[#C2410C] dark:bg-[#F45D22]/15 dark:text-[#FF9A6C]">
                              {formatAuditValue(log.new_value)}
                            </span>
                          ) : null}
                        </p>
                      ) : null}
                      <p className="mt-1 text-[11px] text-admin-muted">
                        {log.actor_name || "Sistem"} · {formatShortDateTimeId(log.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <p className="flex items-start gap-2 px-1 text-[11px] leading-relaxed text-admin-muted">
            <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Pelanggan dapat memantau progres pesanan ini di halaman utama dengan kode{" "}
            <span className="font-mono font-semibold text-admin-ink-2">{current.order_code}</span>.
          </p>
        </div>
      </aside>
    </div>
  );
}

const STATUS_VALUES = new Set<string>(ORDER_STATUSES);
const PAYMENT_VALUES = new Set(["unpaid", "paid", "expired"]);

function formatAuditValue(value: string): string {
  if (STATUS_VALUES.has(value)) return ORDER_STATUS_LABEL[value as OrderStatus];
  if (PAYMENT_VALUES.has(value)) {
    return value === "paid" ? "Lunas" : value === "unpaid" ? "Belum Bayar" : "Kedaluwarsa";
  }
  return value.replace(/^Rp(\d)/, "Rp $1");
}
