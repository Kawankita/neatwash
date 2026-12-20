import { NextResponse, type NextRequest } from "next/server";
import { updateSupabaseSession } from "@/lib/supabase/middleware";

const SESSION_COOKIE = "neatwash_session";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CSRF_PROTECTED_API_PREFIXES = ["/api/admin", "/api/auth", "/api/payments"];

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV !== "production";
  const useHttps = (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");

  const scriptSrc = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"];
  if (isDev) scriptSrc.push("'unsafe-eval'");

  const connectSrc = ["'self'"];
  if (isDev) connectSrc.push("ws:", "wss:");

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${connectSrc.join(" ")}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  // Only ask browsers to upgrade subresources when the app is actually served over HTTPS.
  if (!isDev && useHttps) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

/**
 * Cookie-authenticated API routes accept JSON only and rely on SameSite=Lax.
 * As defense in depth, reject mutating browser requests whose Origin or
 * Sec-Fetch-Site indicates another site. Non-browser clients (webhooks, curl,
 * server-to-server) do not send these headers and are unaffected.
 */
function isSameOriginApiRequest(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const allowedHosts = new Set<string>();

      const candidates = [
        request.nextUrl.host,
        request.headers.get("host"),
        request.headers.get("x-forwarded-host")?.split(",")[0],
      ];
      for (const candidate of candidates) {
        if (candidate) allowedHosts.add(candidate.trim().toLowerCase());
      }
      if (process.env.NEXT_PUBLIC_APP_URL) {
        try {
          allowedHosts.add(new URL(process.env.NEXT_PUBLIC_APP_URL).host.toLowerCase());
        } catch {
          // Ignore malformed public URL; host headers still apply.
        }
      }

      if (!allowedHosts.has(originHost)) return false;
    } catch {
      return false;
    }
  }

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;
  return true;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/api")) {
    const needsCsrfCheck =
      !SAFE_METHODS.has(request.method) &&
      CSRF_PROTECTED_API_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
      );
    if (needsCsrfCheck && !isSameOriginApiRequest(request)) {
      return NextResponse.json({ error: "Permintaan lintas situs ditolak." }, { status: 403 });
    }
    return NextResponse.next();
  }

  // Per-request nonce for a strict Content-Security-Policy. Next.js reads the
  // CSP request header and attaches this nonce to its own inline scripts.
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const isAdminRoute = pathname.startsWith("/admin");
  const isLoginRoute = pathname === "/login";
  const isSensitivePage = isAdminRoute || isLoginRoute;

  // Supabase Auth mode: refresh the session and require a real user.
  const hasSupabaseConfig = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.DATA_BACKEND === "supabase",
  );

  let response: NextResponse;

  if (!isSensitivePage) {
    response = NextResponse.next({ request: { headers: requestHeaders } });
  } else if (hasSupabaseConfig) {
    const result = await updateSupabaseSession(request, {
      "x-nonce": nonce,
      "Content-Security-Policy": csp,
    });
    response = result.response;

    if (isAdminRoute && !result.userId) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      const redirectResponse = NextResponse.redirect(url);
      response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
      response = redirectResponse;
    }
  } else {
    // Demo mode: the cookie is verified cryptographically in the admin layout
    // and in every admin API route. Middleware performs the fast redirect.
    response = NextResponse.next({ request: { headers: requestHeaders } });
    const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
    if (isAdminRoute && !hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      response = NextResponse.redirect(url);
    }
  }

  response.headers.set("Content-Security-Policy", csp);
  if (isSensitivePage) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|.*\\..*).*)"],
};
