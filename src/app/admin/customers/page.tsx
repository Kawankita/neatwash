import type { Metadata } from "next";
import { CustomersClient } from "@/components/admin/CustomersClient";
import { requireAdminPage } from "@/lib/auth";
import { getCustomersWithStats } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pelanggan",
};

export default async function AdminCustomersPage() {
  await requireAdminPage();
  const customers = await getCustomersWithStats();
  return <CustomersClient customers={customers} />;
}
