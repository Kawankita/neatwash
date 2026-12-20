import { ArrowUpRight, BedDouble, Clock3, Footprints, Layers, MessageCircle, Shirt, Sparkles, WashingMachine, Wind, Zap } from "lucide-react";
import type { Service } from "@/lib/types";
import { SERVICE_CATEGORY_LABEL, cn, formatRupiah } from "@/lib/utils";
import { waLink } from "@/lib/site";

const FEATURED_STYLES = [
  {
    card: "bg-primary text-on-primary",
    icon: "bg-white/15 text-on-primary",
    muted: "text-white/85",
    chip: "bg-white/15 text-on-primary",
    button: "bg-surface text-on-surface hover:bg-surface-warm",
  },
  {
    card: "bg-secondary text-on-secondary",
    icon: "bg-on-secondary/10 text-on-secondary",
    muted: "text-on-secondary/80",
    chip: "bg-on-secondary/10 text-on-secondary",
    button: "bg-on-secondary text-surface hover:bg-on-secondary/90",
  },
  {
    card: "bg-tertiary text-on-tertiary",
    icon: "bg-white/15 text-on-tertiary",
    muted: "text-white/85",
    chip: "bg-white/15 text-on-tertiary",
    button: "bg-surface text-on-surface hover:bg-surface-warm",
  },
];

function iconForService(service: Service) {
  const lower = service.name.toLowerCase();
  if (lower.includes("bedcover") || lower.includes("selimut")) return BedDouble;
  if (lower.includes("karpet")) return Layers;
  if (lower.includes("sepatu")) return Footprints;
  if (lower.includes("setrika")) return Shirt;
  if (service.category === "ekspres") return Zap;
  if (service.category === "kiloan") return WashingMachine;
  return Sparkles;
}

function durationLabel(hours: number): string {
  if (hours < 24) return `${hours} jam`;
  const days = Math.round((hours / 24) * 10) / 10;
  return `${String(days).replace(".", ",")} hari`;
}

function serviceMessage(service: Service): string {
  return `Halo NeatWash! Saya ingin memesan layanan *${service.name}* (${formatRupiah(service.price_per_unit)}/${service.unit}). Mohon info ketersediaan jadwal penjemputan hari ini.`;
}

export function ServiceShowcase({ services }: { services: Service[] }) {
  const featured = services.slice(0, 3);
  const others = services.slice(3);

  return (
    <section id="layanan" className="scroll-mt-24 bg-surface py-20 sm:py-24">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <span className="eyebrow text-primary">Layanan NeatWash</span>
          <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface sm:text-[42px]">
            Perawatan tepat untuk setiap jenis kain
          </h2>
          <p className="mt-4 text-pretty text-[15px] leading-relaxed text-on-surface-variant sm:text-[16px]">
            Harga transparan, durasi jelas, dan semua layanan di bawah ini tersinkron langsung dengan katalog
            admin. Pilih layanan favoritmu lalu pesan lewat WhatsApp.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3" data-reveal>
          {featured.map((service, index) => {
            const style = FEATURED_STYLES[index];
            const Icon = iconForService(service);
            return (
              <article
                key={service.id}
                className={cn(
                  "flex min-h-[320px] flex-col justify-between gap-8 rounded-[24px] p-6 shadow-[0_20px_50px_-32px_rgba(26,26,26,0.5)] sm:p-7",
                  style.card,
                )}
              >
                <div className="flex flex-col gap-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className={cn("flex h-12 w-12 items-center justify-center rounded-full", style.icon)}>
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", style.chip)}>
                      {SERVICE_CATEGORY_LABEL[service.category]}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-[22px] font-bold leading-tight">{service.name}</h3>
                    <p className={cn("mt-2 text-pretty text-[14px] leading-relaxed", style.muted)}>
                      {service.description}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="font-display text-[28px] font-bold leading-none tracking-tight">
                        {formatRupiah(service.price_per_unit)}
                        <span className="ml-1 text-[14px] font-medium opacity-80">/{service.unit}</span>
                      </p>
                      <p className={cn("mt-2 inline-flex items-center gap-1.5 text-[13px]", style.muted)}>
                        <Clock3 className="h-4 w-4" aria-hidden="true" />
                        Estimasi {durationLabel(service.duration_hours)}
                      </p>
                    </div>
                    <a
                      href={waLink(serviceMessage(service))}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Pesan ${service.name} via WhatsApp`}
                      className={cn(
                        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all active:scale-95",
                        style.button,
                      )}
                    >
                      <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {others.length > 0 ? (
          <div className="mt-10" data-reveal>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
              <h3 className="font-display text-[20px] font-bold tracking-tight text-on-surface">
                Layanan satuan lainnya
              </h3>
              <p className="text-[13px] text-on-surface-variant">Tanpa minimum berat · harga per potong</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {others.map((service) => {
                const Icon = iconForService(service);
                return (
                  <article
                    key={service.id}
                    className="group flex flex-col justify-between gap-6 rounded-[20px] border border-outline-subtle bg-surface p-5 transition-all hover:-translate-y-0.5 hover:border-outline hover:shadow-soft"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-warm text-primary">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="rounded-full bg-surface-warm px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant">
                          {SERVICE_CATEGORY_LABEL[service.category]}
                        </span>
                      </div>
                      <h4 className="mt-4 font-display text-[17px] font-bold leading-tight text-on-surface">
                        {service.name}
                      </h4>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-on-surface-variant">
                        {service.description}
                      </p>
                    </div>
                    <div>
                      <p className="font-display text-[22px] font-bold tracking-tight text-on-surface">
                        {formatRupiah(service.price_per_unit)}
                        <span className="ml-1 text-[13px] font-medium text-on-surface-variant">/{service.unit}</span>
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-outline-subtle pt-3">
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-on-surface-variant">
                          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                          {durationLabel(service.duration_hours)}
                        </span>
                        <a
                          href={waLink(serviceMessage(service))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold text-primary transition-colors hover:bg-surface-warm"
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          Pesan
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : null}

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-[13px] text-on-surface-variant">
          <Wind className="h-4 w-4 text-primary" aria-hidden="true" />
          Semua layanan menggunakan deterjen ramah lingkungan dan pewangi hypoallergenic.
        </p>
      </div>
    </section>
  );
}
