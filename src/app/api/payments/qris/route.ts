import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getApiAdmin } from "@/lib/auth";
import { getOrderById, savePendingQrisPayment } from "@/lib/db/repository";
import { AppError, errorMessage } from "@/lib/errors";
import { getEnv, isMidtransConfigured } from "@/lib/env";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { qrisRequestSchema } from "@/lib/schemas";
import { createQrisCharge } from "@/lib/services/midtrans";
import { reconcileMidtransOrder } from "@/lib/services/midtrans-reconcile";
import { notifyQrisBillIssued } from "@/lib/services/order-notifications";

export const dynamic = "force-dynamic";

const QR_OPTIONS = {
  errorCorrectionLevel: "M" as const,
  margin: 1,
  width: 480,
  color: { dark: "#141414", light: "#FFFFFF" },
};

/** POST /api/payments/qris — creates a Midtrans (or demo) QRIS bill and sends it via WhatsApp. */
export async function POST(request: Request) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const limit = rateLimit(clientKey(request, "qris-create"), 20, 60_000);
  if (!limit.allowed) {
    return tooManyRequests(limit.retryAfterSeconds, "Terlalu banyak permintaan tagihan QRIS. Coba lagi sebentar.");
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = qrisRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tagihan tidak valid" },
      { status: 400 },
    );
  }

  try {
    let order = await getOrderById(parsed.data.order_id);
    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    }
    if (order.payment_method !== "QRIS") {
      return NextResponse.json(
        { error: "Pesanan ini menggunakan metode COD. Ubah metode pembayaran terlebih dahulu." },
        { status: 400 },
      );
    }
    if (order.payment_status === "paid") {
      return NextResponse.json({ error: "Pesanan ini sudah lunas." }, { status: 409 });
    }
    if (order.order_status === "cancelled") {
      return NextResponse.json({ error: "Pesanan yang dibatalkan tidak dapat ditagihkan." }, { status: 409 });
    }
    if (order.total_amount < 1) {
      return NextResponse.json({ error: "Total tagihan tidak valid." }, { status: 400 });
    }

    // Reconcile any older QRIS references first: a customer may have paid a
    // previous bill after a new one was issued (or a webhook was missed).
    const env = getEnv();
    if (isMidtransConfigured(env)) {
      const reconciled = await reconcileMidtransOrder(order.id);
      if (reconciled.order) order = reconciled.order;
      if (reconciled.order?.payment_status === "paid") {
        return NextResponse.json(
          { error: "Pesanan ini sudah lunas. Pembayaran QRIS terverifikasi di Midtrans." },
          { status: 409 },
        );
      }
    }

    // Demo QRIS bills can only be simulated locally; never issue them in production.
    if (env.NODE_ENV === "production" && !isMidtransConfigured(env)) {
      return NextResponse.json(
        { error: "Pembayaran QRIS belum dikonfigurasi di server. Atur MIDTRANS_SERVER_KEY terlebih dahulu." },
        { status: 503 },
      );
    }

    const charge = await createQrisCharge({
      orderCode: order.order_code,
      amount: order.total_amount,
      customerName: order.customer?.name,
      customerPhone: order.customer?.phone_number,
    });

    await savePendingQrisPayment({
      orderId: order.id,
      referenceId: charge.referenceId,
      qrString: charge.qrString,
      qrisUrl: charge.qrisUrl,
      amount: charge.amount,
    });

    const qrDataUrl = await QRCode.toDataURL(charge.qrString, QR_OPTIONS);

    let whatsapp: { sent: boolean; skipped: boolean } = { sent: false, skipped: true };
    if (order.customer?.phone_number) {
      const updatedOrder = (await getOrderById(order.id)) ?? order;
      const result = await notifyQrisBillIssued(updatedOrder, {
        amount: charge.amount,
        qrisUrl: charge.qrisUrl,
        isDemo: charge.isDemo,
      });
      whatsapp = { sent: result.sent, skipped: result.skipped ?? false };
    }

    return NextResponse.json(
      {
        data: {
          order_id: order.id,
          reference_id: charge.referenceId,
          amount: charge.amount,
          qr_data_url: qrDataUrl,
          qris_url: charge.qrisUrl,
          is_demo: charge.isDemo,
          whatsapp,
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: errorMessage(error, "Gagal membuat tagihan QRIS. Coba lagi.") },
      { status: 500 },
    );
  }
}

/** GET /api/payments/qris?order_id=... — returns the current pending QRIS QR for an order. */
export async function GET(request: Request) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const orderId = new URL(request.url).searchParams.get("order_id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
    return NextResponse.json({ error: "ID pesanan tidak valid" }, { status: 400 });
  }

  const order = await getOrderById(orderId);
  if (!order) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });

  const pending = (order.payments ?? []).find(
    (payment) => payment.provider === "midtrans" && payment.status === "unpaid" && payment.qr_string,
  );
  if (!pending?.qr_string) {
    return NextResponse.json({ error: "Belum ada tagihan QRIS aktif" }, { status: 404 });
  }

  const qrDataUrl = await QRCode.toDataURL(pending.qr_string, QR_OPTIONS);

  return NextResponse.json(
    {
      data: {
        order_id: order.id,
        reference_id: pending.reference_id,
        amount: pending.amount,
        qr_data_url: qrDataUrl,
        qris_url: pending.qris_url,
        is_demo: !isMidtransConfigured(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
