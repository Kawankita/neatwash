import Image from "next/image";
import { Quote, Star } from "lucide-react";
import { TESTIMONIALS } from "@/lib/site";

export function TestimonialsSection() {
  return (
    <section className="bg-surface py-20 sm:py-24">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <span className="eyebrow text-primary">Testimoni pelanggan</span>
          <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface sm:text-[42px]">
            Cucian bersih, pelanggan senang
          </h2>
          <div className="mt-4 flex items-center justify-center gap-2 text-[14px] text-on-surface-variant">
            <span className="flex items-center gap-0.5" aria-label="Rating 4,9 dari 5 bintang">
              {Array.from({ length: 5 }).map((_, index) => (
                <Star key={index} className="h-4 w-4 fill-secondary text-secondary" aria-hidden="true" />
              ))}
            </span>
            <span>
              <strong className="font-semibold text-on-surface">4,9/5</strong> dari 800+ pelanggan setiap bulan
            </span>
          </div>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3" data-reveal>
          {TESTIMONIALS.map((item, index) => (
            <figure
              key={item.name}
              className={`flex flex-col justify-between gap-6 rounded-[24px] border p-6 sm:p-7 ${
                index === 0
                  ? "border-primary/15 bg-surface-warm"
                  : "border-outline-subtle bg-surface shadow-[0_18px_40px_-32px_rgba(26,26,26,0.35)]"
              }`}
            >
              <div>
                <Quote className="h-7 w-7 text-primary/70" aria-hidden="true" />
                <blockquote className="mt-4 text-pretty text-[15px] leading-relaxed text-on-surface">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
              </div>
              <figcaption className="flex items-center gap-3 border-t border-outline-subtle pt-5">
                <div className="relative h-11 w-11 overflow-hidden rounded-full">
                  <Image src={item.image} alt={`Foto ${item.name}`} fill sizes="44px" className="object-cover" />
                </div>
                <div>
                  <p className="text-[14px] font-semibold text-on-surface">{item.name}</p>
                  <p className="text-[12px] text-on-surface-variant">{item.role}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
