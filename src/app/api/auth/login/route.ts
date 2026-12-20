import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createDemoSessionToken,
  getDemoAdminUser,
  getDemoAuthConfigError,
  sessionCookieOptions,
  SESSION_COOKIE,
  verifyDemoCredentials,
} from "@/lib/auth";
import { isSupabaseConfigured, getEnv } from "@/lib/env";
import { parseJsonText, readTextBody } from "@/lib/http";
import { loginSchema } from "@/lib/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clientKey, rateLimit, rateLimitReset, tooManyRequests } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_LOGIN_BODY_BYTES = 8 * 1024;

export async function POST(request: Request) {
  const limited = rateLimit(clientKey(request, "login"), 8, 5 * 60_000);
  if (!limited.allowed) {
    return tooManyRequests(limited.retryAfterSeconds, "Terlalu banyak percobaan login. Coba lagi beberapa menit lagi.");
  }

  const rawBody = await readTextBody(request, MAX_LOGIN_BODY_BYTES);
  if (!rawBody.ok) {
    return NextResponse.json(
      { error: rawBody.reason === "too_large" ? "Permintaan login terlalu besar." : "Data login tidak valid" },
      { status: rawBody.reason === "too_large" ? 413 : 400 },
    );
  }

  const parsed = loginSchema.safeParse(parseJsonText(rawBody.text));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data login tidak valid" },
      { status: 400 },
    );
  }
  const { email, password } = parsed.data;

  // Per-account limit stops distributed/rotating-IP brute force against one admin account.
  const accountKey = `login:account:${email.trim().toLowerCase()}`;
  const accountLimited = rateLimit(accountKey, 12, 15 * 60_000);
  if (!accountLimited.allowed) {
    return tooManyRequests(
      accountLimited.retryAfterSeconds,
      "Terlalu banyak percobaan login untuk akun ini. Coba lagi beberapa menit lagi.",
    );
  }

  const env = getEnv();

  if (isSupabaseConfigured(env)) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase belum dikonfigurasi" }, { status: 500 });
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profile?.role !== "admin") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Akun ini tidak memiliki akses admin dashboard." },
        { status: 403 },
      );
    }

    rateLimitReset(accountKey);

    return NextResponse.json({
      data: {
        id: data.user.id,
        email: data.user.email ?? email,
        name: profile.full_name ?? "Admin",
        role: "admin",
      },
    });
  }

  const configError = getDemoAuthConfigError(env);
  if (configError) {
    console.error(`[auth] Login demo dinonaktifkan di production: ${configError}`);
    return NextResponse.json(
      {
        error:
          "Login demo dinonaktifkan di production. Atur AUTH_SECRET (min. 32 karakter) dan ADMIN_PASSWORD (min. 12 karakter) yang kuat, atau gunakan Supabase Auth.",
      },
      { status: 503 },
    );
  }

  if (!verifyDemoCredentials(email, password)) {
    return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
  }

  rateLimitReset(accountKey);

  const user = getDemoAdminUser();
  const token = createDemoSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());

  return NextResponse.json({
    data: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
}
