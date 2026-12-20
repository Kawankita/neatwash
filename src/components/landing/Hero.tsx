import Image from "next/image";
import { ArrowDown, Calculator, Clock3, MapPin, MessageCircle, Shirt, Sparkles, Star, Truck, WashingMachine } from "lucide-react";
import { siteConfig, waLink, whatsappOpeningMessage } from "@/lib/site";

const LEFT_FEATURES = [
  { icon: Shirt, title: "Wangi & lembut", text: "Deterjen ramah kain yang menjaga serat dan warna tetap terawat." },
  { icon: WashingMachine, title: "Bersih menyeluruh", text: "Dicuci dengan suhu terkontrol lalu dilipat rapi sebelum diantar." },
];

const RIGHT_FEATURES = [
  { icon: Sparkles, title: "Noda membandel?", text: "Pre-treatment khusus untuk noda kopi, minyak, dan tinta." },
  { icon: Clock3, title: "Ekspres 6 jam", text: "Butuh cepat? Layanan kilat tersedia setiap hari, termasuk akhir pekan." },
];

export function Hero() {
  return (
    <div className="relative overflow-hidden bg-surface-warm text-on-surface">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-secondary/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 top-56 h-80 w-80 rounded-full bg-primary/10 blur-3xl"
      />

      <section id="beranda" className="container-page relative pb-14 pt-8 sm:pt-12 lg:pb-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow text-primary-deep">
            <span className="h-px w-6 bg-primary" aria-hidden="true" />
            Delivering excellence every step ahead
            <span className="h-px w-6 bg-primary" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-balance font-display text-[40px] font-bold leading-[1.06] tracking-[-0.035em] text-on-surface sm:text-[56px] lg:text-[68px]">
            Laundry bersih, dijemput &amp; diantar{" "}
            <span className="relative inline-block text-primary">
              tanpa repot.
              <svg
                className="absolute -bottom-2 left-0 h-3 w-full text-secondary"
                viewBox="0 0 220 12"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M3 9C45 3 96 2 217 6" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-[16px] leading-relaxed text-on-surface-variant sm:text-[18px]">
            Pesan lewat WhatsApp tanpa formulir panjang. Asisten AI kami bantu catat pesanan, kurir menjemput ke
            rumah, dan kamu bisa pantau setiap tahap cucian secara real-time.
          </p>

          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <a
              href={waLink(whatsappOpeningMessage())}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary shadow-[0_16px_30px_-16px_rgba(200,67,10,0.8)] transition-all hover:bg-primary-deep hover:shadow-[0_18px_34px_-14px_rgba(200,67,10,0.75)] active:scale-[0.98]"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              Pesan via WhatsApp
            </a>
            <a
              href="#kalkulator"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-on-surface/15 bg-white/70 px-6 text-[15px] font-semibold text-on-surface backdrop-blur transition-all hover:border-on-surface/30 hover:bg-white active:scale-[0.98]"
            >
              <Calculator className="h-5 w-5" aria-hidden="true" />
              Hitung estimasi biaya
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] font-medium text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              Penjemputan tersedia hari ini
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-secondary text-secondary" aria-hidden="true" />
              4,9 dari 800+ pelanggan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-primary" aria-hidden="true" />
              Gratis ongkir area Kemang
            </span>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 items-end gap-6 sm:mt-16 lg:grid-cols-12 lg:gap-8">
          <div className="order-2 grid grid-cols-2 gap-4 lg:order-1 lg:col-span-3 lg:flex lg:flex-col lg:gap-8 lg:pb-10">
            {LEFT_FEATURES.map((feature) => (
              <FeatureCallout key={feature.title} {...feature} />
            ))}
          </div>

          <div className="order-1 flex justify-center lg:order-2 lg:col-span-6">
            <div data-hero-arch className="relative w-full max-w-[350px]">
              <div className="hero-arch-mask relative bg-primary p-3 pb-3 shadow-lift">
                <div className="relative h-[370px] overflow-hidden rounded-t-full rounded-b-[16px] sm:h-[430px]">
                  <Image
                    src="/images/img-01.jpg"
                    alt="Tumpukan handuk dan pakaian bersih yang baru selesai dicuci di NeatWash"
                    fill
                    priority
                    sizes="(max-width: 1024px) 350px, 350px"
                    className="object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"
                  />
                  <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-2xl bg-white/95 px-3.5 py-3 shadow-soft backdrop-blur">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-warm text-primary">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-[12px] font-semibold leading-tight text-on-surface">Antar-jemput gratis</p>
                        <p className="text-[11px] leading-tight text-on-surface-variant">Kemang · Senopati · Cilandak</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#E7F6EE] px-2.5 py-1 text-[11px] font-semibold text-success">
                      Live
                    </span>
                  </div>
                </div>
              </div>
              <div className="absolute -right-3 top-10 hidden rotate-3 rounded-2xl border border-outline-subtle bg-white px-3.5 py-2.5 shadow-soft sm:block">
                <p className="text-[11px] font-medium text-on-surface-variant">Estimasi selesai</p>
                <p className="text-[14px] font-bold text-on-surface">48 jam kerja</p>
              </div>
            </div>
          </div>

          <div className="order-3 grid grid-cols-2 gap-4 lg:col-span-3 lg:flex lg:flex-col lg:gap-8 lg:pb-10">
            {RIGHT_FEATURES.map((feature) => (
              <FeatureCallout key={feature.title} {...feature} />
            ))}
          </div>
        </div>

        <dl className="mt-12 grid grid-cols-2 gap-y-6 border-t border-outline/80 pt-8 sm:mt-16 lg:grid-cols-4" data-reveal>
          <StatItem value={siteConfig.stats.happyCustomers} label="Pelanggan aktif per bulan" />
          <StatItem value={siteConfig.stats.ordersDelivered} label="Pesanan diantar tepat waktu" />
          <StatItem value={siteConfig.stats.onTimeRate} label="Ketepatan waktu penjemputan" />
          <StatItem value={siteConfig.stats.avgRating} label="Rating kepuasan pelanggan" />
        </dl>

        <a
          href="#layanan"
          className="mx-auto mt-10 hidden min-h-11 w-fit items-center gap-2 rounded-full px-4 text-[13px] font-medium text-on-surface-variant transition-colors hover:text-on-surface lg:inline-flex"
        >
          Lihat layanan &amp; harga
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}

function FeatureCallout({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Shirt;
  title: string;
  text: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center lg:max-w-[240px] lg:self-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-tint text-on-surface-tint">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-[14px] font-semibold text-on-surface">{title}</p>
      <p className="text-pretty text-[13px] leading-relaxed text-on-surface-variant">{text}</p>
    </div>
  );
}

function StatItem({ value, label }: { value: string; label: string }) {
  return (
    <div className="px-2 text-center lg:text-left">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="block font-display text-[30px] font-bold leading-none tracking-tight text-on-surface sm:text-[36px]">
          {value}
        </span>
        <span className="mt-2 block text-[13px] leading-snug text-on-surface-variant">{label}</span>
      </dd>
    </div>
  );
}
