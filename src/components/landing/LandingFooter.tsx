import Link from "next/link";
import { Clock3, Instagram, Mail, MapPin, MessageCircle, Phone, ShieldCheck, WashingMachine } from "lucide-react";
import { formatWhatsAppDisplay, siteConfig, waLink, whatsappOpeningMessage } from "@/lib/site";

const FOOTER_LINKS = [
  { href: "#layanan", label: "Layanan & Harga" },
  { href: "#kalkulator", label: "Kalkulator Estimasi" },
  { href: "#proses", label: "Cara Kerja" },
  { href: "#area", label: "Area Jemput" },
  { href: "#tracking", label: "Cek Status Pesanan" },
  { href: "#faq", label: "FAQ" },
];

export function LandingFooter() {
  return (
    <footer id="kontak" className="scroll-mt-24 bg-on-surface pb-8 pt-16 text-surface">
      <div className="container-page">
        <div className="grid gap-10 border-b border-white/10 pb-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link href="#beranda" className="inline-flex items-center gap-2.5" aria-label="NeatWash — kembali ke atas">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary">
                <WashingMachine className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-[20px] font-bold tracking-tight text-surface">NeatWash</span>
            </Link>
            <p className="mt-4 max-w-xs text-pretty text-[14px] leading-relaxed text-white/65">
              {siteConfig.description}
            </p>
            <a
              href={waLink(whatsappOpeningMessage())}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-secondary px-5 text-[14px] font-bold text-on-secondary transition-all hover:brightness-95 active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Chat WhatsApp
            </a>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-white/45">Jelajahi</h2>
            <ul className="mt-4 space-y-1">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-9 items-center text-[14px] text-white/70 transition-colors hover:text-surface"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-white/45">Hubungi kami</h2>
            <ul className="mt-4 space-y-3 text-[14px] text-white/70">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                <span>{siteConfig.address}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                <a
                  href={waLink(whatsappOpeningMessage())}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-6 items-center transition-colors hover:text-surface"
                >
                  {formatWhatsAppDisplay()}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                <a href={`mailto:${siteConfig.email}`} className="inline-flex min-h-6 items-center transition-colors hover:text-surface">
                  {siteConfig.email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                <span>
                  {siteConfig.hours}
                  <span className="mt-0.5 block text-[12px] text-white/45">{siteConfig.reception}</span>
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-white/45">Untuk tim &amp; mitra</h2>
            <div className="mt-4 rounded-[20px] border border-white/10 bg-white/[0.04] p-4">
              <p className="text-[14px] font-semibold text-surface">Dashboard operasional</p>
              <p className="mt-1 text-[13px] leading-relaxed text-white/60">
                Kelola pesanan AI WhatsApp, jadwal kurir, penimbangan, dan pembayaran QRIS.
              </p>
              <Link
                href="/login"
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-[13px] font-semibold text-surface transition-colors hover:bg-white/15"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Masuk Admin
              </Link>
            </div>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-[13px] font-medium text-white/65 transition-colors hover:text-surface"
            >
              <Instagram className="h-4 w-4" aria-hidden="true" />
              @neatwash.id
            </a>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-2 pt-6 text-[12px] text-white/45 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} NeatWash. Seluruh hak cipta dilindungi.</p>
          <p>Dibuat dengan teliti untuk cucian yang lebih bersih.</p>
        </div>
      </div>
    </footer>
  );
}
