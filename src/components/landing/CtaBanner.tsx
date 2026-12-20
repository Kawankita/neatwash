import { ArrowRight, MessageCircle, Sparkles } from "lucide-react";
import { waLink, whatsappOpeningMessage } from "@/lib/site";

export function CtaBanner() {
  return (
    <section className="bg-surface pb-20 pt-4 sm:pb-24">
      <div className="container-page">
        <div
          className="relative overflow-hidden rounded-[32px] bg-primary px-6 py-10 text-on-primary sm:px-10 sm:py-12 lg:px-14"
          data-reveal
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full border-[28px] border-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-secondary/25 blur-2xl"
          />

          <div className="relative grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Penjemputan hari ini masih tersedia
              </span>
              <h2 className="mt-4 max-w-2xl text-balance font-display text-[30px] font-bold leading-tight tracking-[-0.03em] sm:text-[40px]">
                Bebaskan akhir pekanmu. Biar NeatWash yang mengurus cucian.
              </h2>
              <p className="mt-3 max-w-xl text-pretty text-[15px] leading-relaxed text-white/85">
                Pesan dalam satu menit lewat WhatsApp, pilih COD atau QRIS, dan lihat status cucianmu kapan saja.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:flex-col lg:items-stretch">
              <a
                href={waLink(whatsappOpeningMessage())}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-surface px-6 text-[15px] font-bold text-on-surface shadow-sm transition-all hover:bg-surface-warm active:scale-[0.98]"
              >
                <MessageCircle className="h-5 w-5 text-primary" aria-hidden="true" />
                Pesan via WhatsApp
              </a>
              <a
                href="#kalkulator"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/35 px-6 text-[15px] font-semibold text-on-primary transition-colors hover:bg-white/10"
              >
                Hitung estimasi
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
