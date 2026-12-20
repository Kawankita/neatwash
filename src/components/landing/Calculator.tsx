"use client";

import { useId, useMemo, useState } from "react";
import { Banknote, Clock3, MessageCircle, Minus, Plus, QrCode, ShieldCheck, Truck } from "lucide-react";
import type { PaymentMethod, Service } from "@/lib/types";
import { SERVICE_CATEGORY_LABEL, cn, formatNumber, formatRupiah } from "@/lib/utils";
import { waLink } from "@/lib/site";

export function Calculator({ services }: { services: Service[] }) {
  const selectId = useId();
  const qtyId = useId();
  const initial = services.find((service) => service.is_popular) ?? services[0];
  const [serviceId, setServiceId] = useState(initial?.id ?? "");
  const [qty, setQty] = useState<number>(initial?.unit === "pcs" ? 2 : 5);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");

  const service = useMemo(
    () => services.find((item) => item.id === serviceId) ?? services[0],
    [serviceId, services],
  );

  if (!service) {
    return (
      <section id="kalkulator" className="bg-surface-warm py-20">
        <div className="container-page text-center text-on-surface-variant">
          Kalkulator estimasi belum tersedia karena belum ada layanan aktif.
        </div>
      </section>
    );
  }

  const step = service.unit === "kg" ? 0.5 : 1;
  const minQty = service.unit === "kg" ? 2 : 1;
  const total = Math.round(qty * service.price_per_unit);
  const presets = service.unit === "kg" ? [2, 4, 6, 8] : [1, 2, 3, 5];

  const handleServiceChange = (nextId: string) => {
    setServiceId(nextId);
    const next = services.find((item) => item.id === nextId);
    if (next) setQty(next.unit === "kg" ? 5 : 2);
  };

  const setSafeQty = (value: number) => {
    if (Number.isNaN(value)) return;
    setQty(Math.min(500, Math.max(minQty, Math.round(value / step) * step)));
  };

  const durationLabel =
    service.duration_hours < 24
      ? `${service.duration_hours} jam`
      : `${String(Math.round((service.duration_hours / 24) * 10) / 10).replace(".", ",")} hari`;

  const message = [
    "Halo NeatWash! Saya ingin memesan laundry:",
    `• Layanan: ${service.name}`,
    `• Perkiraan ${service.unit === "kg" ? "berat" : "jumlah"}: ${formatNumber(qty)} ${service.unit}`,
    `• Estimasi biaya: ${formatRupiah(total)}`,
    `• Metode bayar: ${paymentMethod === "COD" ? "COD (tunai)" : "QRIS"}`,
    "• Jadwal jemput: (mohon info slot hari ini)",
    "",
    "Mohon konfirmasi ketersediaan jadwalnya. Terima kasih!",
  ].join("\n");

  return (
    <section id="kalkulator" className="relative scroll-mt-24 overflow-hidden bg-surface-warm py-20 sm:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-white/60 to-transparent"
      />
      <div className="container-page relative">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end" data-reveal>
          <div className="max-w-xl">
            <span className="eyebrow text-primary">Kalkulator estimasi</span>
            <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface sm:text-[42px]">
              Tahu perkiraan biayanya sebelum chat
            </h2>
          </div>
          <p className="max-w-md text-pretty text-[15px] leading-relaxed text-on-surface-variant">
            Pilih layanan dan masukkan perkiraan berat atau jumlah. Hasil estimasi otomatis terbawa ke pesan
            WhatsApp-mu saat memesan.
          </p>
        </div>

        <div
          className="mt-10 grid overflow-hidden rounded-[28px] border border-outline-subtle bg-surface shadow-soft lg:grid-cols-12"
          data-reveal
        >
          <div className="flex flex-col gap-7 p-6 sm:p-8 lg:col-span-7 lg:p-10">
            <div>
              <label htmlFor={selectId} className="text-[14px] font-semibold text-on-surface">
                1. Pilih layanan
              </label>
              <div className="relative mt-2.5">
                <select
                  id={selectId}
                  value={service.id}
                  onChange={(event) => handleServiceChange(event.target.value)}
                  className="min-h-12 w-full appearance-none rounded-2xl border border-outline bg-surface-warm/50 px-4 pr-11 text-[15px] font-medium text-on-surface transition-colors hover:border-primary/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                >
                  {services.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — {formatRupiah(item.price_per_unit)}/{item.unit} ·{" "}
                      {SERVICE_CATEGORY_LABEL[item.category]}
                    </option>
                  ))}
                </select>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-on-surface-variant"
                >
                  ▾
                </span>
              </div>
              <p className="mt-2.5 text-[13px] leading-relaxed text-on-surface-variant">{service.description}</p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={qtyId} className="text-[14px] font-semibold text-on-surface">
                  2. Perkiraan {service.unit === "kg" ? "berat" : "jumlah"}
                </label>
                <span className="text-[12px] font-medium text-on-surface-variant">
                  Minimal {minQty} {service.unit}
                </span>
              </div>

              <div className="mt-2.5 flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setSafeQty(qty - step)}
                  aria-label={`Kurangi ${step} ${service.unit}`}
                  className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-outline bg-surface text-on-surface transition-colors hover:bg-surface-warm"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="relative flex-1">
                  <input
                    id={qtyId}
                    type="number"
                    inputMode="decimal"
                    min={minQty}
                    max={500}
                    step={step}
                    value={qty}
                    onChange={(event) => setSafeQty(Number.parseFloat(event.target.value))}
                    className="h-12 w-full rounded-2xl border border-outline bg-surface-warm/50 px-4 pr-14 text-center font-display text-[20px] font-bold tabular-nums text-on-surface transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-on-surface-variant">
                    {service.unit}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSafeQty(qty + step)}
                  aria-label={`Tambah ${step} ${service.unit}`}
                  className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-outline bg-surface text-on-surface transition-colors hover:bg-surface-warm"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQty(preset)}
                    aria-pressed={qty === preset}
                    className={cn(
                      "min-h-11 rounded-full border px-4 text-[13px] font-semibold transition-colors",
                      qty === preset
                        ? "border-primary bg-primary text-on-primary"
                        : "border-outline bg-surface text-on-surface-variant hover:border-primary/50 hover:text-on-surface",
                    )}
                  >
                    {preset} {service.unit}
                  </button>
                ))}
              </div>
            </div>

            <fieldset>
              <legend className="text-[14px] font-semibold text-on-surface">3. Metode pembayaran</legend>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("COD")}
                  aria-pressed={paymentMethod === "COD"}
                  className={cn(
                    "flex min-h-[60px] items-center gap-3 rounded-2xl border px-4 text-left transition-all",
                    paymentMethod === "COD"
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-outline bg-surface hover:border-primary/40",
                  )}
                >
                  <Banknote className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    <span className="block text-[14px] font-semibold text-on-surface">COD</span>
                    <span className="block text-[12px] text-on-surface-variant">Bayar tunai saat jemput/antar</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("QRIS")}
                  aria-pressed={paymentMethod === "QRIS"}
                  className={cn(
                    "flex min-h-[60px] items-center gap-3 rounded-2xl border px-4 text-left transition-all",
                    paymentMethod === "QRIS"
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-outline bg-surface hover:border-primary/40",
                  )}
                >
                  <QrCode className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    <span className="block text-[14px] font-semibold text-on-surface">QRIS</span>
                    <span className="block text-[12px] text-on-surface-variant">Link QRIS dikirim via WhatsApp</span>
                  </span>
                </button>
              </div>
            </fieldset>

            <p className="flex items-start gap-2 text-[12px] leading-relaxed text-on-surface-variant">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              Estimasi ini bukan tagihan final. Total akhir dihitung dari berat/jumlah aktual saat penimbangan
              oleh kurir, sesuai harga layanan yang berlaku.
            </p>
          </div>

          <div className="flex flex-col justify-between gap-8 bg-on-surface p-6 text-surface sm:p-8 lg:col-span-5 lg:p-10">
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-white/55">
                  Estimasi biaya
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-medium text-white/80">
                  {SERVICE_CATEGORY_LABEL[service.category]}
                </span>
              </div>

              <p className="mt-5 font-display text-[40px] font-bold leading-none tracking-[-0.03em] tabular-nums text-surface sm:text-[46px]" aria-live="polite">
                {formatRupiah(total)}
              </p>
              <p className="mt-2.5 text-[13px] text-white/65">
                {formatNumber(qty)} {service.unit} × {formatRupiah(service.price_per_unit)}/{service.unit}
              </p>

              <dl className="mt-8 space-y-3 border-t border-white/10 pt-6 text-[14px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-white/65">Layanan</dt>
                  <dd className="text-right font-medium text-surface">{service.name}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="inline-flex items-center gap-2 text-white/65">
                    <Clock3 className="h-4 w-4" aria-hidden="true" />
                    Estimasi selesai
                  </dt>
                  <dd className="font-medium text-surface">{durationLabel}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="inline-flex items-center gap-2 text-white/65">
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    Ongkir area utama
                  </dt>
                  <dd className="font-medium text-[#8DE3B5]">Gratis</dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-3">
                  <dt className="text-white/65">Pembayaran</dt>
                  <dd className="font-medium text-surface">{paymentMethod === "COD" ? "COD (tunai)" : "QRIS"}</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-3">
              <a
                href={waLink(message)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-secondary px-5 text-[15px] font-bold text-on-secondary transition-all hover:brightness-95 active:scale-[0.98]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                Pesan lewat WhatsApp
              </a>
              <p className="text-center text-[12px] leading-relaxed text-white/55">
                Pesan otomatis berisi ringkasan estimasi di atas. Kamu tinggal lengkapi alamat &amp; jadwal jemput.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
