import type { Metadata } from "next";
import { PaymentsClient, type PaymentRow } from "@/components/admin/PaymentsClient";
import { requireAdminPage } from "@/lib/auth";
import { getPayments } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pembayaran",
};

export default async function AdminPaymentsPage() {
  await requireAdminPage();
  const payments = await getPayments();

  const rows: PaymentRow[] = payments.map((payment) => ({
    id: payment.id,
    order_id: payment.order_id,
    provider: payment.provider,
    reference_id: payment.reference_id,
    qris_url: payment.qris_url,
    amount: payment.amount,
    status: payment.status,
    paid_at: payment.paid_at,
    created_at: payment.created_at,
    order: payment.order,
  }));

  return <PaymentsClient payments={rows} />;
}
