"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, LoaderCircle, LockKeyhole, LogIn, ShieldCheck } from "lucide-react";
import { loginSchema, type LoginInput } from "@/lib/schemas";

interface LoginFormProps {
  demoMode: boolean;
  /** True only when the built-in demo credentials are active (development default). */
  demoDefaultPassword?: boolean;
  demoEmail?: string;
}

export function LoginForm({ demoMode, demoDefaultPassword = false, demoEmail }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setServerError(payload?.error ?? "Gagal masuk. Coba lagi beberapa saat lagi.");
        return;
      }
      const nextParam = searchParams.get("next");
      const safeNext = nextParam && /^\/admin(?:[/?#]|$)/.test(nextParam) ? nextParam : "/admin";
      router.replace(safeNext);
      router.refresh();
    } catch {
      setServerError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    }
  };

  const fillDemo = () => {
    if (!demoDefaultPassword) return;
    setValue("email", demoEmail ?? "admin@neatwash.id", { shouldValidate: true });
    setValue("password", "neatwash123", { shouldValidate: true });
    setServerError(null);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-7 flex flex-col gap-4">
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger/5 px-4 py-3 text-[13px] leading-relaxed text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <div>
        <label htmlFor="email" className="text-[13px] font-semibold text-on-surface">
          Email admin
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          placeholder="nama@neatwash.id"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
          className="mt-2 h-12 w-full rounded-2xl border border-outline bg-surface px-4 text-[15px] text-on-surface transition-colors placeholder:text-on-surface-variant/55 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-danger"
        />
        {errors.email ? (
          <p id="email-error" className="mt-1.5 text-[12px] font-medium text-danger">
            {errors.email.message}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="password" className="text-[13px] font-semibold text-on-surface">
          Password
        </label>
        <div className="relative mt-2">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Masukkan password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
            className="h-12 w-full rounded-2xl border border-outline bg-surface pl-4 pr-12 text-[15px] text-on-surface transition-colors placeholder:text-on-surface-variant/55 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-danger"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
            aria-pressed={showPassword}
            className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-warm hover:text-on-surface"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {errors.password ? (
          <p id="password-error" className="mt-1.5 text-[12px] font-medium text-danger">
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-1 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary shadow-[0_16px_30px_-18px_rgba(200,67,10,0.9)] transition-all hover:bg-primary-deep active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
      >
        {isSubmitting ? (
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogIn className="h-4 w-4" aria-hidden="true" />
        )}
        {isSubmitting ? "Memeriksa..." : "Masuk ke Dashboard"}
      </button>

      {demoMode ? (
        <div className="rounded-2xl border border-outline-subtle bg-surface-warm/70 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="text-[12px] leading-relaxed text-on-surface-variant">
              <p className="font-semibold text-on-surface">Mode demo lokal</p>
              {demoDefaultPassword ? (
                <>
                  <p className="mt-0.5">
                    Email{" "}
                    <span className="font-mono font-semibold text-on-surface">{demoEmail ?? "admin@neatwash.id"}</span>
                    {" · "}Password <span className="font-mono font-semibold text-on-surface">neatwash123</span>
                  </p>
                  <button
                    type="button"
                    onClick={fillDemo}
                    className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface px-3 text-[12px] font-semibold text-primary shadow-sm transition-colors hover:bg-white"
                  >
                    <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
                    Isi kredensial demo
                  </button>
                </>
              ) : (
                <p className="mt-0.5">
                  Gunakan kredensial admin yang dikonfigurasi di server (ADMIN_EMAIL / ADMIN_PASSWORD).
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
