import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getEnv, isSupabaseConfigured } from "@/lib/env";

/**
 * Request-scoped Supabase client that reads/writes the auth cookies set by
 * `@supabase/ssr`. Returns null when Supabase is not configured (demo mode).
 */
export async function createSupabaseServerClient() {
  const env = getEnv();
  if (!isSupabaseConfigured(env)) return null;

  const cookieStore = await cookies();

  return createServerClient(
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
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Called from a Server Component: cookie refresh is handled by middleware.
          }
        },
      },
    },
  );
}
