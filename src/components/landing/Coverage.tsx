import Image from "next/image";
import { Clock3, CreditCard, MapPin, MessageCircle, Navigation, Truck } from "lucide-react";
import { siteConfig, waLink } from "@/lib/site";

export function CoverageSection() {
  return (
    <section id="area" className="scroll-mt-24 bg-surface py-20 sm:py-24">
      <div className="container-page">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6" data-reveal>
            <span className="eyebrow text-primary">Area layanan</span>
            <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface sm:text-[42px]">
              Kurir kami menjemput ke area Jakarta Selatan &amp; sekitarnya
            </h2>
            <p className="mt-4 max-w-xl text-pretty text-[15px] leading-relaxed text-on-surface-variant sm:text-[16px]">
              Gratis ongkir untuk area utama. Di luar daftar berikut, tim kami akan menghitung ongkir khusus
              berdasarkan jarak dari studio Kemang.
            </p>

            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-2">
              {siteConfig.serviceAreas.map((area) => {
                const free = area.eta === "Gratis ongkir";
                return (
                  <li
                    key={area.name}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-outline-subtle bg-surface px-4 py-3"
                  >
                    <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-on-surface">
                      <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      {area.name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        free ? "bg-[#E7F6EE] text-success" : "bg-surface-warm text-on-surface-variant"
                      }`}
                    >
                      {free ? "Gratis" : "8 km"}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href={waLink("Halo NeatWash, saya di luar area utama. Boleh cek ongkir untuk alamat saya?")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-deep"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Cek ongkir alamatku
              </a>
              <span className="text-[13px] text-on-surface-variant">Balasan cepat via WhatsApp</span>
            </div>
          </div>

          <div className="lg:col-span-6" data-reveal>
            <div className="relative h-[380px] overflow-hidden rounded-[28px] sm:h-[440px]">
              <Image
                src="/images/img-10.jpg"
                alt="Pelanggan tersenyum membawa keranjang pakaian bersih hasil laundry NeatWash"
                fill
                sizes="(max-width: 1024px) 100vw, 560px"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent" />
              <div className="absolute inset-x-4 bottom-4 grid gap-3 sm:inset-x-6 sm:bottom-6 sm:grid-cols-3">
                <InfoTile icon={Clock3} label="Jam operasional" value="07.00–21.00 WIB" />
                <InfoTile icon={Navigation} label="Resepsionis" value="Buka 24 jam" />
                <InfoTile icon={CreditCard} label="Pembayaran" value="COD / QRIS" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-surface-warm px-4 py-3 text-[13px] text-on-surface-variant">
              <span className="inline-flex items-center gap-2">
                <Truck className="h-4 w-4 text-primary" aria-hidden="true" />
                Estimasi tiba kurir 45–60 menit di jam yang dipilih
              </span>
              <span className="hidden font-semibold text-on-surface sm:inline">Setiap hari</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function InfoTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock3;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-white/95 px-3.5 py-3 shadow-soft backdrop-blur">
      <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-on-surface-variant">
        <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        {label}
      </p>
      <p className="mt-1 text-[14px] font-bold text-on-surface">{value}</p>
    </div>
  );
}
