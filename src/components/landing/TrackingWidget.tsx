"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Banknote,
  Check,
  Clock3,
  LoaderCircle,
  PackageSearch,
  QrCode,
  Scale,
  Search,
  Sparkles,
} from "lucide-react";
import type { TrackingResult } from "@/lib/types";
import { useLivePolling } from "@/hooks/use-live-polling";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, cn, formatDateTimeId, formatNumber, formatRupiah } from "@/lib/utils";

const TRACKING_POLL_MS = 5000;

function formatWibTime(timestamp: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(timestamp));
}

type TrackingResponse =
  | { data: TrackingResult; status: number; error?: undefined }
  | { data?: undefined; error: string; status: number };

async function requestTracking(normalizedCode: string): Promise<TrackingResponse> {
  try {
    const response = await fetch(`/api/orders/track?code=${encodeURIComponent(normalizedCode)}`, {
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => null)) as
      | { data?: TrackingResult; error?: string }
      | null;
    if (!response.ok || !payload?.data) {
      return {
        error: payload?.error ?? "Pesanan tidak ditemukan. Periksa kembali kode pesananmu.",
        status: response.status,
      };
    }
    return { data: payload.data, status: response.status };
  } catch {
    return {
      error: "Tidak dapat terhubung ke server. Periksa koneksi internetmu lalu coba lagi.",
      status: 0,
    };
  }
}

export function TrackingSection() {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<TrackingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const trackedCodeRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);

  const runTrack = async (rawCode: string) => {
    const normalized = rawCode.trim().toUpperCase();
    const seq = ++requestSeqRef.current;
    // Pause background polling for the previously tracked order while searching.
    trackedCodeRef.current = null;
    if (!normalized) {
      setError("Masukkan kode pesanan terlebih dahulu.");
      setResult(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const outcome = await requestTracking(normalized);
    if (seq !== requestSeqRef.current) return;
    if (outcome.data) {
      trackedCodeRef.current = outcome.data.order_code;
      setResult(outcome.data);
      setCode(outcome.data.order_code);
      setLastUpdatedAt(Date.now());
      setError(null);
    } else {
      trackedCodeRef.current = null;
      setResult(null);
      setError(outcome.error);
    }
    setLoading(false);
  };

  const refreshTracked = useCallback(async (): Promise<boolean> => {
    const tracked = trackedCodeRef.current;
    if (!tracked) return false;
    const outcome = await requestTracking(tracked);
    if (trackedCodeRef.current !== tracked) return false;
    if (outcome.data) {
      setResult(outcome.data);
      setLastUpdatedAt(Date.now());
      setError(null);
      return true;
    }
    // Keep the last known result on transient errors (network/429/5xx);
    // only a definitive not-found/invalid response clears it.
    if (outcome.status === 404 || outcome.status === 400) {
      trackedCodeRef.current = null;
      setResult(null);
      setError(outcome.error);
    }
    return false;
  }, []);

  const live = useLivePolling(refreshTracked, {
    enabled: Boolean(result) && !loading,
    intervalMs: TRACKING_POLL_MS,
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runTrack(code);
  };

  return (
    <section id="tracking" className="scroll-mt-24 overflow-hidden bg-on-surface py-20 text-surface sm:py-24">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start lg:gap-14">
          <div className="lg:col-span-5" data-reveal>
            <span className="eyebrow text-secondary">Cek status pesanan</span>
            <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-surface sm:text-[42px]">
              Pantau cucianmu, dari dijemput sampai kembali ke rumah
            </h2>
            <p className="mt-4 text-pretty text-[15px] leading-relaxed text-white/70 sm:text-[16px]">
              Masukkan kode pesanan yang kamu terima di WhatsApp. Demi privasi, halaman ini hanya menampilkan
              progres, layanan, dan total tagihan — tanpa nomor HP atau alamat lengkap.
            </p>

            <div className="mt-8 space-y-3">
              {[
                { icon: Sparkles, text: "Diperbarui otomatis setiap admin mengubah status" },
                { icon: Scale, text: "Berat aktual & total tagihan final terlihat transparan" },
                { icon: Banknote, text: "Status pembayaran COD dan QRIS tercantum jelas" },
              ].map((item) => (
                <div key={item.text} className="flex items-start gap-3 text-[14px] text-white/80">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-secondary">
                    <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {item.text}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7" data-reveal>
            <div className="rounded-[28px] bg-surface p-5 text-on-surface shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)] sm:p-7">
              <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row" noValidate>
                <div className="flex-1">
                  <label htmlFor="tracking-code" className="sr-only">
                    Kode pesanan
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                      aria-hidden="true"
                    />
                    <input
                      id="tracking-code"
                      name="code"
                      value={code}
                      onChange={(event) => setCode(event.target.value.toUpperCase())}
                      placeholder="Contoh: LND-202612-001"
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={20}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? "tracking-error" : undefined}
                      className="h-12 w-full rounded-full border border-outline bg-surface-warm/50 pl-11 pr-4 font-mono text-[14px] font-medium uppercase tracking-wide text-on-surface placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-deep disabled:cursor-wait disabled:opacity-70"
                >
                  {loading ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Search className="h-4 w-4" aria-hidden="true" />
                  )}
                  {loading ? "Mencari..." : "Cek Status"}
                </button>
              </form>

              <div className="mt-5">
                {error ? (
                  <div
                    id="tracking-error"
                    role="alert"
                    className="flex items-start gap-3 rounded-2xl border border-danger/20 bg-danger/5 p-4 text-[13px] leading-relaxed text-danger"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                ) : null}

                {loading ? (
                  <div className="space-y-3" aria-hidden="true">
                    <div className="skeleton h-24 w-full" />
                    <div className="grid grid-cols-3 gap-3">
                      <div className="skeleton h-16" />
                      <div className="skeleton h-16" />
                      <div className="skeleton h-16" />
                    </div>
                  </div>
                ) : null}

                {!loading && result ? (
                  <>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
                      <span className="inline-flex items-center gap-1.5" aria-live="off">
                        <span className="relative flex h-2 w-2" aria-hidden="true">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                        </span>
                        <span className="font-medium text-on-surface">Diperbarui otomatis</span>
                        {lastUpdatedAt ? <span>· {formatWibTime(lastUpdatedAt)} WIB</span> : null}
                        {live.refreshing ? <span>· menyegarkan…</span> : null}
                      </span>
                      <span>Tanpa perlu refresh halaman</span>
                    </div>
                    <p className="sr-only" role="status" aria-live="polite">
                      Status pesanan {ORDER_STATUS_LABEL[result.order_status]}, pembayaran{" "}
                      {PAYMENT_STATUS_LABEL[result.payment_status]}, total {formatRupiah(result.total_amount)}.
                    </p>
                    <TrackingResultCard result={result} />
                  </>
                ) : null}

                {!loading && !result && !error ? (
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-outline bg-surface-warm/40 px-5 py-8 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-warm text-primary">
                      <PackageSearch className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="text-[14px] font-semibold text-on-surface">Kode pesanan ada di pesan WhatsApp</p>
                    <p className="max-w-sm text-[13px] leading-relaxed text-on-surface-variant">
                      Formatnya seperti <span className="font-mono font-semibold text-on-surface">LND-202612-001</span>.
                      Masukkan kode lalu tekan Cek Status.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TrackingResultCard({ result }: { result: TrackingResult }) {
  const cancelled = result.order_status === "cancelled";
  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-surface-warm/60 p-4">
        <div>
          <p className="font-mono text-[12px] font-semibold uppercase tracking-wider text-on-surface-variant">
            {result.order_code}
          </p>
          <h3 className="mt-1 font-display text-[20px] font-bold text-on-surface">{result.service_name}</h3>
          <p className="mt-1 text-[13px] text-on-surface-variant">
            {result.actual_qty !== null
              ? `${formatNumber(result.actual_qty)} aktual`
              : `${formatNumber(result.estimated_qty)} estimasi`}
            {" · "}Dijemput {formatDateTimeId(result.pickup_schedule)}
          </p>
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold",
              cancelled ? "bg-on-surface/10 text-on-surface" : "bg-primary text-on-primary",
            )}
          >
            {ORDER_STATUS_LABEL[result.order_status]}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold",
              result.payment_status === "paid"
                ? "bg-[#E7F6EE] text-success"
                : result.payment_status === "expired"
                  ? "bg-danger/10 text-danger"
                  : "bg-secondary/25 text-on-secondary",
            )}
          >
            {result.payment_method === "QRIS" ? (
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {result.payment_method} · {PAYMENT_STATUS_LABEL[result.payment_status]}
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-outline-subtle p-4">
          <dt className="text-[12px] text-on-surface-variant">Total tagihan</dt>
          <dd className="mt-1 font-display text-[20px] font-bold tabular-nums text-on-surface">
            {formatRupiah(result.total_amount)}
          </dd>
        </div>
        <div className="rounded-2xl border border-outline-subtle p-4">
          <dt className="text-[12px] text-on-surface-variant">Jumlah</dt>
          <dd className="mt-1 font-display text-[20px] font-bold tabular-nums text-on-surface">
            {formatNumber(result.actual_qty ?? result.estimated_qty)}
            <span className="ml-1 text-[13px] font-medium text-on-surface-variant">{result.unit}</span>
          </dd>
        </div>
        <div className="rounded-2xl border border-outline-subtle p-4">
          <dt className="inline-flex items-center gap-1.5 text-[12px] text-on-surface-variant">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Pesanan dibuat
          </dt>
          <dd className="mt-1 text-[14px] font-semibold text-on-surface">{formatDateTimeId(result.created_at)}</dd>
        </div>
      </dl>

      {cancelled ? (
        <div className="flex items-start gap-3 rounded-2xl border border-on-surface/10 bg-on-surface/5 p-4 text-[13px] text-on-surface-variant">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Pesanan ini telah dibatalkan. Hubungi kami via WhatsApp bila butuh bantuan lebih lanjut.
        </div>
      ) : (
        <>
          <div className="hidden sm:block" aria-hidden="true">
            <ol className="flex items-start justify-between gap-1">
              {result.steps.map((step, index) => {
                const nextReached = result.steps[index + 1]?.reached ?? false;
                return (
                  <li key={step.status} className="relative flex flex-1 flex-col items-center text-center">
                    {index < result.steps.length - 1 ? (
                      <span
                        className={cn(
                          "absolute left-1/2 top-3.5 h-0.5 w-full",
                          nextReached ? "bg-primary" : "bg-outline",
                        )}
                      />
                    ) : null}
                    <span
                      className={cn(
                        "relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors",
                        step.reached
                          ? "border-primary bg-primary text-on-primary"
                          : "border-outline bg-surface text-on-surface-variant",
                      )}
                    >
                      {step.reached ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                    </span>
                    <span
                      className={cn(
                        "mt-2 max-w-[92px] text-[11px] font-medium leading-tight",
                        step.reached ? "text-on-surface" : "text-on-surface-variant/70",
                      )}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <ol className="space-y-0 sm:hidden" aria-label="Riwayat status pesanan">
            {result.steps.map((step, index) => (
              <li key={step.status} className="relative flex gap-3 pb-4 last:pb-0">
                {index < result.steps.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-[13px] top-7 h-[calc(100%-1.25rem)] w-0.5",
                      result.steps[index + 1]?.reached ? "bg-primary" : "bg-outline",
                    )}
                  />
                ) : null}
                <span
                  className={cn(
                    "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold",
                    step.reached
                      ? "border-primary bg-primary text-on-primary"
                      : "border-outline bg-surface text-on-surface-variant",
                  )}
                >
                  {step.reached ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                </span>
                <div className="flex flex-col">
                  <span
                    className={cn(
                      "text-[13px] font-semibold leading-7",
                      step.reached ? "text-on-surface" : "text-on-surface-variant/70",
                    )}
                  >
                    {step.label}
                  </span>
                  {step.at ? (
                    <span className="text-[11px] text-on-surface-variant">{formatDateTimeId(step.at)}</span>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
