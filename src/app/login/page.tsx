import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CheckCircle2, Quote, WashingMachine } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentUser } from "@/lib/auth";
import { getEnv, isSupabaseConfigured } from "@/lib/env";
import { getDemoAuthConfigError } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Masuk Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user?.role === "admin") redirect("/admin");

  const env = getEnv();
  // Never advertise demo credentials in production (demo login is disabled
  // there unless strong, non-default credentials are configured).
  const demoMode = !isSupabaseConfigured(env) && getDemoAuthConfigError(env) === null;
  // Only the built-in development password is shown on the login page; a custom
  // production password (and the admin email) must never be serialized to clients.
  const demoDefaultPassword = demoMode && env.ADMIN_PASSWORD === "neatwash123";

  return (
    <div className="grid min-h-dvh bg-surface-warm lg:grid-cols-12">
      <section className="relative hidden overflow-hidden bg-on-surface p-10 text-surface lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-primary/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-secondary/20 blur-3xl"
        />

        <Link href="/" className="relative inline-flex w-fit items-center gap-2.5" aria-label="NeatWash — beranda">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary">
            <WashingMachine className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-[20px] font-bold tracking-tight text-surface">NeatWash</span>
        </Link>

        <div className="relative max-w-xl">
          <span className="eyebrow text-secondary">Dashboard operasional</span>
          <h1 className="mt-4 text-balance font-display text-[42px] font-bold leading-[1.08] tracking-[-0.03em] text-surface xl:text-[52px]">
            Semua pesanan, kurir, dan pembayaran dalam satu layar.
          </h1>
          <p className="mt-5 max-w-md text-pretty text-[16px] leading-relaxed text-white/70">
            Pantau pesanan dari asisten AI WhatsApp, konfirmasi jadwal jemput, catat berat aktual, dan kirim
            tagihan QRIS tanpa berpindah aplikasi.
          </p>

          <ul className="mt-8 space-y-3">
            {[
              "Ringkasan pendapatan 7 hari & kapasitas penjemputan",
              "Audit log setiap perubahan status dan berat aktual",
              "Tagihan QRIS Midtrans + verifikasi webhook otomatis",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-[14px] text-white/80">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-end gap-5">
          <div className="relative h-40 w-32 shrink-0 overflow-hidden rounded-[22px]">
            <Image
              src="/images/img-06.jpg"
              alt="Tim NeatWash menyiapkan pesanan pelanggan"
              fill
              sizes="128px"
              className="object-cover"
            />
          </div>
          <figure className="max-w-sm rounded-[22px] border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
            <Quote className="h-5 w-5 text-secondary" aria-hidden="true" />
            <blockquote className="mt-2 text-[13px] leading-relaxed text-white/80">
              Semenjak pakai dashboard ini, konfirmasi jemput pagi selesai dalam 20 menit. Semua tercatat rapi.
            </blockquote>
            <figcaption className="mt-3 text-[12px] font-semibold text-surface">
              Raka Pratama <span className="font-normal text-white/55">· Admin Operasional</span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:col-span-6 xl:col-span-5">
        <div className="mx-auto w-full max-w-[420px]">
          <div className="flex items-center justify-between gap-3 lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label="NeatWash — beranda">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary">
                <WashingMachine className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-[20px] font-bold tracking-tight text-on-surface">NeatWash</span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-on-surface-variant"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Beranda
            </Link>
          </div>

          <div className="mt-10 lg:mt-0">
            <span className="eyebrow text-primary">Area terbatas</span>
            <h2 className="mt-3 font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface">
              Selamat datang kembali
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-on-surface-variant">
              Masuk dengan akun admin NeatWash untuk membuka dashboard operasional.
            </p>

            <Suspense fallback={<div className="skeleton mt-7 h-72 w-full" />}>
              <LoginForm
                demoMode={demoMode}
                demoDefaultPassword={demoDefaultPassword}
                demoEmail={demoDefaultPassword ? env.ADMIN_EMAIL : undefined}
              />
            </Suspense>

            <div className="mt-6 flex items-center justify-between gap-3 border-t border-outline/70 pt-5 text-[12px] text-on-surface-variant">
              <span>Pelanggan ingin memesan atau cek status?</span>
              <Link
                href="/#tracking"
                className="inline-flex min-h-9 items-center font-semibold text-primary transition-colors hover:text-primary-deep"
              >
                Cek status pesanan
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
