import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getEnv, isSupabaseConfigured, type AppEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types";

export const SESSION_COOKIE = "neatwash_session";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  shift: string;
}

interface DemoTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

const INSECURE_AUTH_SECRETS = new Set([
  "neatwash-dev-secret-change-me",
  "replace-with-a-long-random-string-at-least-16-chars",
]);
const INSECURE_ADMIN_PASSWORDS = new Set(["neatwash123"]);
const PRODUCTION_MIN_SECRET_LENGTH = 32;
const PRODUCTION_MIN_PASSWORD_LENGTH = 12;

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function sign(data: string, secret: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

function hashText(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** Constant-time comparison of arbitrary strings (hashing hides length). */
function safeEqualText(a: string, b: string): boolean {
  return timingSafeEqual(hashText(a), hashText(b));
}

/**
 * Demo auth (local JSON backend) is a development convenience. In production
 * it is disabled unless strong, non-default credentials are supplied so that a
 * default deployment cannot be accessed with the documented demo password or
 * forged cookies signed with the public fallback secret.
 */
export function getDemoAuthConfigError(env: AppEnv = getEnv()): string | null {
  if (env.NODE_ENV !== "production" || isSupabaseConfigured(env)) return null;
  if (
    env.AUTH_SECRET.length < PRODUCTION_MIN_SECRET_LENGTH ||
    INSECURE_AUTH_SECRETS.has(env.AUTH_SECRET)
  ) {
    return "AUTH_SECRET harus diisi minimal 32 karakter acak dan bukan nilai default.";
  }
  if (
    env.ADMIN_PASSWORD.length < PRODUCTION_MIN_PASSWORD_LENGTH ||
    INSECURE_ADMIN_PASSWORDS.has(env.ADMIN_PASSWORD)
  ) {
    return "ADMIN_PASSWORD harus diisi minimal 12 karakter dan bukan password default.";
  }
  return null;
}

export function createDemoSessionToken(user: SessionUser, maxAgeSeconds = 60 * 60 * 8): string {
  const env = getEnv();
  const configError = getDemoAuthConfigError(env);
  if (configError) throw new Error(configError);

  const payload: DemoTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
  };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body, env.AUTH_SECRET)}`;
}

export function verifyDemoSessionToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const env = getEnv();
  if (getDemoAuthConfigError(env)) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  if (!body || !signature) return null;

  const expected = sign(body, env.AUTH_SECRET);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as DemoTokenPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (payload.role !== "admin" && payload.role !== "courier") return null;
    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      shift: "Shift Pagi",
    };
  } catch {
    return null;
  }
}

export function verifyDemoCredentials(email: string, password: string): boolean {
  const env = getEnv();
  if (getDemoAuthConfigError(env)) return false;

  const emailMatch = safeEqualText(email.trim().toLowerCase(), env.ADMIN_EMAIL.toLowerCase());
  const passwordMatch = safeEqualText(password, env.ADMIN_PASSWORD);
  return emailMatch && passwordMatch;
}

export function getDemoAdminUser(): SessionUser {
  const env = getEnv();
  return {
    id: "demo-admin",
    email: env.ADMIN_EMAIL,
    name: env.ADMIN_NAME,
    role: "admin",
    shift: "Shift Pagi",
  };
}

/**
 * Returns the authenticated dashboard user. In Supabase mode this validates
 * the JWT with Supabase Auth and loads the role from `profiles`; in demo mode
 * it verifies the signed HttpOnly cookie.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const env = getEnv();

  if (isSupabaseConfigured(env)) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .maybeSingle();

    const role = (profile?.role ?? "courier") as UserRole;
    return {
      id: user.id,
      email: user.email ?? "",
      name: profile?.full_name ?? user.email?.split("@")[0] ?? "Admin",
      role,
      shift: "Shift Pagi",
    };
  }

  const cookieStore = await cookies();
  return verifyDemoSessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}

/** For Server Components: redirects unauthenticated / non-admin users to /login. */
export async function requireAdminPage(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    redirect("/login?next=/admin");
  }
  return user;
}

/** For Route Handlers: returns the admin user or null (caller returns 401/403). */
export async function getApiAdmin(): Promise<SessionUser | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export function sessionCookieOptions(maxAgeSeconds = 60 * 60 * 8) {
  const env = getEnv();
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.NODE_ENV === "production",
    priority: "high" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
