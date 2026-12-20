import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "lenis/dist/lenis.css";
import "./globals.css";

// Self-hosted variable fonts (latin subset) so production builds never depend
// on fetching Google Fonts at build time and the CSP can keep font-src 'self'.
const jakarta = localFont({
  src: "./fonts/PlusJakartaSans-latin.woff2",
  variable: "--font-jakarta",
  display: "swap",
  weight: "400 800",
});

const inter = localFont({
  src: "./fonts/Inter-latin.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "400 700",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "NeatWash — Laundry Antar-Jemput & Pesan via WhatsApp",
    template: "%s · NeatWash",
  },
  description:
    "NeatWash: laundry antar-jemput di Jakarta Selatan. Pesan lewat WhatsApp, bayar COD atau QRIS, dan pantau status cucian secara real-time.",
  keywords: ["laundry jakarta", "laundry antar jemput", "laundry whatsapp", "neatwash", "cuci kering lipat"],
  openGraph: {
    title: "NeatWash — Delivering excellence every step ahead",
    description:
      "Laundry antar-jemput dengan pemesanan AI WhatsApp, pembayaran COD/QRIS, dan tracking real-time.",
    type: "website",
    locale: "id_ID",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F2EBE1",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${inter.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
