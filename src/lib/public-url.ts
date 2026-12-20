import "server-only";

import { getEnv } from "@/lib/env";

const FALLBACK_SITE_URL = "https://neatwash.vercel.app";

/** Public website URL used in WhatsApp messages; never expose localhost to customers. */
export function publicSiteUrl(): string {
  const configured = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  return /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(configured)
    ? FALLBACK_SITE_URL
    : configured;
}
