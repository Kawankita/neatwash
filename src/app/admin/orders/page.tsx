import type { Metadata } from "next";
import { OrdersClient } from "@/components/admin/OrdersClient";
import { requireAdminPage } from "@/lib/auth";
import { getDashboardStats, getOrders } from "@/lib/db/repository";
import { orderListQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pesanan",
};

const FALLBACK_QUERY = orderListQuerySchema.parse({});

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();
  const rawParams = await searchParams;
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawParams)) {
    if (typeof value === "string") flat[key] = value;
    else if (Array.isArray(value) && typeof value[0] === "string") flat[key] = value[0];
  }

  const parsed = orderListQuerySchema.safeParse(flat);
  const query = parsed.success ? parsed.data : FALLBACK_QUERY;

  const [result, stats] = await Promise.all([getOrders(query), getDashboardStats()]);
  const totalOrders = Object.values(stats.statusCounts).reduce((total, count) => total + count, 0);

  return <OrdersClient result={result} query={query} statusCounts={stats.statusCounts} totalOrders={totalOrders} />;
}
