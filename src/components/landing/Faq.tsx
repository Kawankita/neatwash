import { ChevronDown, MessageCircle } from "lucide-react";
import { FAQ_ITEMS, waLink } from "@/lib/site";

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 bg-surface-warm py-20 sm:py-24">
      <div className="container-page">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5" data-reveal>
            <span className="eyebrow text-primary">Pertanyaan umum</span>
            <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface sm:text-[42px]">
              Masih ada yang ingin ditanyakan?
            </h2>
            <p className="mt-4 max-w-md text-pretty text-[15px] leading-relaxed text-on-surface-variant sm:text-[16px]">
              Berikut jawaban untuk pertanyaan yang paling sering masuk. Kalau belum terjawab, asisten AI kami
              siap membantu lewat WhatsApp setiap hari.
            </p>

            <div className="mt-8 rounded-[24px] border border-outline bg-surface/80 p-5">
              <p className="text-[14px] font-semibold text-on-surface">Butuh jawaban langsung?</p>
              <p className="mt-1 text-[13px] leading-relaxed text-on-surface-variant">
                Tanya harga, cek area jemput, atau langsung buat pesanan lewat chat.
              </p>
              <a
                href={waLink("Halo NeatWash, saya punya pertanyaan tentang layanan laundry.")}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-deep"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Tanya via WhatsApp
              </a>
            </div>
          </div>

          <div className="lg:col-span-7" data-reveal>
            <div className="space-y-3">
              {FAQ_ITEMS.map((item, index) => (
                <details
                  key={item.q}
                  open={index === 0}
                  className="group rounded-[20px] border border-outline-subtle bg-surface px-5 py-1 open:border-primary/25 open:shadow-soft sm:px-6"
                >
                  <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-display text-[16px] font-bold leading-snug text-on-surface marker:content-none [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-warm text-on-surface-variant transition-transform duration-200 group-open:rotate-180 group-open:bg-primary group-open:text-on-primary">
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </summary>
                  <p className="pb-5 pr-6 text-pretty text-[14px] leading-relaxed text-on-surface-variant">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
