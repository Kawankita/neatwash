"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, MessageCircle, ShieldCheck, WashingMachine, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatWhatsAppDisplay, siteConfig, waLink, whatsappOpeningMessage } from "@/lib/site";

const NAV_LINKS = [
  { href: "#layanan", label: "Layanan" },
  { href: "#kalkulator", label: "Hitung Estimasi" },
  { href: "#proses", label: "Cara Kerja" },
  { href: "#area", label: "Area & Jam" },
  { href: "#tracking", label: "Cek Status" },
  { href: "#faq", label: "FAQ" },
];

export function LandingNavbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-all duration-300",
        scrolled
          ? "border-b border-outline/70 bg-surface-warm/90 shadow-[0_8px_30px_-24px_rgba(26,26,26,0.5)] backdrop-blur-md"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="container-page flex h-[72px] items-center justify-between gap-4">
        <Link href="#beranda" className="flex items-center gap-2.5 rounded-full" aria-label="NeatWash — kembali ke atas">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary shadow-sm">
            <WashingMachine className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-[20px] font-bold tracking-tight text-on-surface">NeatWash</span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-3.5 py-2 text-[14px] font-medium text-on-surface-variant transition-colors hover:bg-white/70 hover:text-on-surface"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium text-on-surface-variant transition-colors hover:bg-white/70 hover:text-on-surface"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Admin
          </Link>
          <a
            href={waLink(whatsappOpeningMessage())}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-[14px] font-semibold text-on-primary shadow-sm transition-all hover:bg-primary-deep active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Pesan via WhatsApp
          </a>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <a
            href={waLink(whatsappOpeningMessage())}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary text-on-primary"
            aria-label="Pesan via WhatsApp"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-outline bg-white/70 text-on-surface"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-nav" className="border-t border-outline/70 bg-surface-warm/95 backdrop-blur-md md:hidden">
          <nav aria-label="Navigasi seluler" className="container-page flex flex-col gap-1 py-4">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center rounded-xl px-3 text-[15px] font-medium text-on-surface transition-colors hover:bg-white/70"
              >
                {link.label}
              </a>
            ))}
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-outline/70 pt-4">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[14px] font-medium text-on-surface-variant"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Masuk Admin
              </Link>
              <a
                href={waLink(whatsappOpeningMessage())}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 text-[14px] font-semibold text-on-primary"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Pesan via WhatsApp
              </a>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function WhatsAppNumberBadge() {
  return (
    <span className="sr-only">WhatsApp {formatWhatsAppDisplay()}</span>
  );
}
