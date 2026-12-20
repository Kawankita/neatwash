import { NextResponse } from "next/server";
import { getApiAdmin } from "@/lib/auth";
import { getOrderById, markPaymentPaidByReference } from "@/lib/db/repository";
import { AppError, errorMessage } from "@/lib/errors";
import { getEnv, isMidtransConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/orders/[id]/qris-simulate
 * Local demo helper ONLY: in non-production, when Midtrans is not configured,
 * marks the latest pending QRIS payment as paid so the full flow can be tested
 * end-to-end. Returns 403 when Midtrans credentials are present or in production.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const env = getEnv();
  if (env.NODE_ENV === "production" || isMidtransConfigured(env)) {
    return NextResponse.json(
      { error: "Simulasi hanya tersedia di lingkungan pengembangan saat Midtrans belum dikonfigurasi." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "ID pesanan tidak valid" }, { status: 400 });
  }

  try {
    const order = await getOrderById(id);
    if (!order) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    if (order.payment_method !== "QRIS") {
      return NextResponse.json({ error: "Pesanan ini bukan pesanan QRIS." }, { status: 400 });
    }
    const pending = (order.payments ?? []).find(
      (payment) => payment.provider === "midtrans" && payment.status === "unpaid" && payment.reference_id,
    );
    if (!pending?.reference_id) {
      return NextResponse.json(
        { error: "Belum ada tagihan QRIS aktif. Buat tagihan QRIS terlebih dahulu." },
        { status: 400 },
      );
    }

    const result = await markPaymentPaidByReference(pending.reference_id, {
      actorName: "Simulasi Demo (Admin)",
    });
    if (!result) {
      return NextResponse.json({ error: "Tagihan QRIS tidak ditemukan." }, { status: 404 });
    }

    // The repository sends the WhatsApp payment confirmation once, only when
    // the order actually transitions to paid.
    return NextResponse.json({ data: result.order });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
