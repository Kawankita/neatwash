"use client";

import { useEffect } from "react";
import { RefreshCw, WashingMachine } from "lucide-react";

export default function LandingError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[landing] render error", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-5 py-16">
      <div className="w-full max-w-md rounded-[28px] border border-outline bg-surface p-8 text-center shadow-soft">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <WashingMachine className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-display text-[24px] font-bold text-on-surface">Ups, halaman belum bisa dimuat</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-on-surface-variant">
          Sepertinya ada gangguan koneksi ke data layanan kami. Coba muat ulang beberapa saat lagi, atau pesan
          langsung lewat WhatsApp.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-deep"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Coba lagi
        </button>
      </div>
    </div>
  );
}
