import Link from "next/link";
import { ArrowLeft, WashingMachine } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-5 py-16">
      <div className="w-full max-w-md rounded-[28px] border border-outline bg-surface p-8 text-center shadow-soft">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <WashingMachine className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="mt-5 text-[12px] font-semibold uppercase tracking-[0.16em] text-primary">Halaman 404</p>
        <h1 className="mt-2 font-display text-[26px] font-bold text-on-surface">Sepertinya nyasar, ya?</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-on-surface-variant">
          Halaman yang kamu cari tidak ditemukan. Yuk kembali ke beranda untuk melihat layanan NeatWash.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-deep"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
