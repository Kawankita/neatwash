import type { Metadata } from "next";
import { ReportsClient } from "@/components/admin/ReportsClient";
import { requireAdminPage } from "@/lib/auth";
import { getDashboardStats } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Laporan",
};

export default async function AdminReportsPage() {
  await requireAdminPage();
  const stats = await getDashboardStats();
  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return <ReportsClient stats={stats} monthLabel={monthLabel} />;
}
