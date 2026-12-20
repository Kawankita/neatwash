import type { Metadata } from "next";
import { ServicesClient } from "@/components/admin/ServicesClient";
import { requireAdminPage } from "@/lib/auth";
import { getServices } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Layanan",
};

export default async function AdminServicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();
  const [services, params] = await Promise.all([getServices(), searchParams]);
  const initialCreateOpen = params.new === "1" || params.new === "true";

  return <ServicesClient initialServices={services} initialCreateOpen={initialCreateOpen} />;
}
