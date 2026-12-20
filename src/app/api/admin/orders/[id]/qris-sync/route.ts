import { NextResponse } from "next/server";
import { getApiAdmin } from "@/lib/auth";
import { getOrderById } from "@/lib/db/repository";
import { AppError, errorMessage } from "@/lib/errors";
import { getEnv, isMidtransConfigured } from "@/lib/env";
import { reconcileMidtransOrder } from "@/lib/services/midtrans-reconcile";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/orders/[id]/qris-sync
 * Reconciles pending/expired QRIS references for an order against Midtrans.
 * Helps recover from missed Midtrans notifications without manual DB edits.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "ID pesanan tidak valid" }, { status: 400 });
  }

  const env = getEnv();
  if (!isMidtransConfigured(env)) {
    return NextResponse.json(
      { error: "Sinkronisasi Midtrans belum dikonfigurasi. Atur MIDTRANS_SERVER_KEY terlebih dahulu." },
      { status: 503 },
    );
  }

  try {
    const existing = await getOrderById(id);
    if (!existing) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    if (existing.payment_method !== "QRIS") {
      return NextResponse.json(
        { error: "Pesanan ini tidak memakai metode pembayaran QRIS." },
        { status: 400 },
      );
    }

    const result = await reconcileMidtransOrder(id);
    if (!result.order) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });

    return NextResponse.json(
      {
        data: result.order,
        sync: {
          checked: result.checked,
          paid: result.paid,
          expired: result.expired,
          errors: result.errors,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: errorMessage(error, "Gagal menyinkronkan status pembayaran QRIS. Coba lagi.") },
      { status: 500 },
    );
  }
}
