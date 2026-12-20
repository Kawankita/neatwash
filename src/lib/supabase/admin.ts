import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getEnv, isSupabaseConfigured } from "@/lib/env";

let cached: SupabaseClient | null = null;

/**
 * Service-role client. NEVER import this from a Client Component.
 * Authorization must always be verified by the caller before using it.
 */
export function createSupabaseAdminClient(): SupabaseClient {
  const env = getEnv();
  if (!isSupabaseConfigured(env)) {
    throw new Error("Supabase is not configured");
  }
  if (cached) return cached;

  cached = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL as string,
    env.SUPABASE_SERVICE_ROLE_KEY as string,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    },
  );
  return cached;
}
