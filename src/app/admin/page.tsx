import type { Metadata } from "next";
import { DashboardClient } from "@/components/admin/DashboardClient";
import { requireAdminPage } from "@/lib/auth";
import { getDashboardStats } from "@/lib/db/repository";
import {
  getEnv,
  isGeminiConfigured,
  isMidtransConfigured,
  isWhatsAppConfigured,
  useSupabaseBackend,
} from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview",
};

function wibGreeting(hour: number): string {
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export default async function AdminOverviewPage() {
  // Authenticate before loading dashboard data so unauthenticated requests do no work.
  const user = await requireAdminPage();
  const stats = await getDashboardStats();
  const env = getEnv();
  const now = new Date();

  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(now),
  );
  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(now);

  return (
    <DashboardClient
      stats={stats}
      greeting={wibGreeting(hour)}
      userName={user.name}
      monthLabel={monthLabel}
      modes={{
        gemini: isGeminiConfigured(env),
        whatsapp: isWhatsAppConfigured(env),
        midtrans: isMidtransConfigured(env),
        supabase: useSupabaseBackend(env),
      }}
    />
  );
}
