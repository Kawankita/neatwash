import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getEnv, isSupabaseConfigured } from "@/lib/env";

export interface SupabaseSessionResult {
  response: NextResponse;
  userId: string | null;
}

/**
 * Refreshes the Supabase Auth session on matched requests and returns the
 * response carrying updated cookies plus the authenticated user id (if any).
 * Extra headers (nonce + CSP) are merged into every forwarded request.
 */
export async function updateSupabaseSession(
  request: NextRequest,
  extraRequestHeaders?: Record<string, string>,
): Promise<SupabaseSessionResult> {
  const buildHeaders = () => {
    const headers = new Headers(request.headers);
    if (extraRequestHeaders) {
      for (const [key, value] of Object.entries(extraRequestHeaders)) {
        headers.set(key, value);
      }
    }
    return headers;
  };

  let response = NextResponse.next({ request: { headers: buildHeaders() } });

  const env = getEnv();
  if (!isSupabaseConfigured(env)) return { response, userId: null };

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL as string,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
    {
      cookieOptions: {
        path: "/",
        sameSite: "lax",
        secure: env.NODE_ENV === "production",
        httpOnly: true,
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: buildHeaders() } });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { response, userId: user?.id ?? null };
}
