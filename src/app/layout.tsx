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

const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://neatwash.vercel.app"
).replace(/\/+$/, "");

const SITE_NAME = "NeatWash";
const SITE_TITLE = "NeatWash — Laundry Antar-Jemput & Pesan via WhatsApp";
const SITE_DESCRIPTION =
  "NeatWash: laundry antar-jemput di Jakarta Selatan. Pesan lewat WhatsApp, bayar COD atau QRIS, dan pantau status cucian secara real-time.";
const SOCIAL_TITLE = "NeatWash — Laundry Antar-Jemput via WhatsApp";
const SOCIAL_DESCRIPTION =
  "Laundry bersih, dijemput & diantar tanpa repot di Jakarta Selatan. Pesan lewat WhatsApp, bayar COD/QRIS, dan pantau status cucian real-time.";
const SOCIAL_IMAGE = {
  url: "/og-image.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "NeatWash — laundry bersih, dijemput & diantar tanpa repot. Pesan via WhatsApp, bayar COD atau QRIS, pantau status real-time.",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: SITE_TITLE,
    template: "%s · NeatWash",
  },
  description: SITE_DESCRIPTION,
  keywords: ["laundry jakarta", "laundry antar jemput", "laundry whatsapp", "neatwash", "cuci kering lipat"],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "/",
    siteName: SITE_NAME,
    title: SOCIAL_TITLE,
    description: SOCIAL_DESCRIPTION,
    images: [SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SOCIAL_TITLE,
    description: SOCIAL_DESCRIPTION,
    images: [SOCIAL_IMAGE],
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
