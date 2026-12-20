import { z } from "zod";

const optionalString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().url().optional(),
);

const optionalKey = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(1).optional(),
);

/** Treats blank env values as unset so `.env.example` blanks fall back to dev defaults. */
const defaultedString = (defaultValue: string, schema: z.ZodString) =>
  z.preprocess(
    (value) =>
      value === undefined || (typeof value === "string" && value.trim() === "")
        ? undefined
        : value,
    schema.default(defaultValue),
  );

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),

  // Data backend: "local" is a zero-setup JSON store, "supabase" uses Postgres + RLS.
  DATA_BACKEND: z.enum(["local", "supabase"]).default("local"),

  // Supabase
  NEXT_PUBLIC_SUPABASE_URL: optionalUrl,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalKey,
  SUPABASE_SERVICE_ROLE_KEY: optionalKey,

  // Gemini
  GEMINI_API_KEY: optionalKey,
  GEMINI_MODEL: defaultedString("gemini-3.5-flash-lite", z.string()),

  // WhatsApp provider: "meta" = WhatsApp Cloud API, "openwa" = self-hosted OpenWA gateway
  WHATSAPP_PROVIDER: z.enum(["meta", "openwa"]).default("meta"),

  // WhatsApp Cloud API (Meta)
  WHATSAPP_ACCESS_TOKEN: optionalKey,
  WHATSAPP_PHONE_NUMBER_ID: optionalKey,
  WHATSAPP_VERIFY_TOKEN: defaultedString("neatwash-verify-token", z.string().min(4)),
  WHATSAPP_APP_SECRET: optionalKey,

  // OpenWA (https://github.com/rmyndharis/OpenWA) — self-hosted gateway, linked via QR/pairing code
  OPENWA_BASE_URL: optionalUrl,
  OPENWA_API_KEY: optionalKey,
  OPENWA_SESSION_ID: optionalKey,
  OPENWA_WEBHOOK_SECRET: optionalKey,

  // Midtrans
  MIDTRANS_SERVER_KEY: optionalKey,
  MIDTRANS_CLIENT_KEY: optionalKey,
  MIDTRANS_IS_PRODUCTION: z.enum(["true", "false"]).default("false"),

  // Demo-mode admin auth (ignored when Supabase Auth is active)
  ADMIN_EMAIL: defaultedString("admin@neatwash.id", z.string().email()),
  ADMIN_PASSWORD: defaultedString("neatwash123", z.string().min(6)),
  ADMIN_NAME: defaultedString("Raka Pratama", z.string()),
  AUTH_SECRET: defaultedString("neatwash-dev-secret-change-me", z.string().min(16)),

  // Public business profile
  NEXT_PUBLIC_WA_NUMBER: defaultedString("15556372268", z.string()),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  cached = parsed.data;
  return cached;
}

export function isSupabaseConfigured(env: AppEnv = getEnv()): boolean {
  return Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL &&
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function useSupabaseBackend(env: AppEnv = getEnv()): boolean {
  return env.DATA_BACKEND === "supabase" && isSupabaseConfigured(env);
}

export function isMidtransConfigured(env: AppEnv = getEnv()): boolean {
  return Boolean(env.MIDTRANS_SERVER_KEY);
}

export function isOpenWaConfigured(env: AppEnv = getEnv()): boolean {
  return Boolean(
    env.WHATSAPP_PROVIDER === "openwa" &&
      env.OPENWA_BASE_URL &&
      env.OPENWA_API_KEY &&
      env.OPENWA_SESSION_ID,
  );
}

export function isWhatsAppConfigured(env: AppEnv = getEnv()): boolean {
  if (env.WHATSAPP_PROVIDER === "openwa") return isOpenWaConfigured(env);
  return Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
}

export function isGeminiConfigured(env: AppEnv = getEnv()): boolean {
  return Boolean(env.GEMINI_API_KEY);
}
