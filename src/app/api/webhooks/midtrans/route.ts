import { NextResponse } from "next/server";
import { z } from "zod";
import {
  expirePaymentByReference,
  markPaymentPaidByReference,
} from "@/lib/db/repository";
import { AppError } from "@/lib/errors";
import { parseJsonText, readTextBody } from "@/lib/http";
import { verifyMidtransSignature } from "@/lib/services/midtrans";

export const dynamic = "force-dynamic";

const MAX_NOTIFICATION_BYTES = 64 * 1024;

const midtransNotificationSchema = z.object({
  order_id: z.string().min(1).max(128),
  status_code: z.string().min(1).max(16),
  gross_amount: z.string().min(1).max(32),
  signature_key: z.string().min(1).max(256),
  transaction_status: z.string().min(1).max(64),
  transaction_id: z.string().max(128).optional(),
  payment_type: z.string().max(64).optional(),
  fraud_status: z.string().max(32).optional(),
});

/**
 * POST /api/webhooks/midtrans
 * Verifies SHA512 signature before trusting any field, then updates payment
 * + order status and notifies the customer on WhatsApp.
 */
export async function POST(request: Request) {
  const bodyResult = await readTextBody(request, MAX_NOTIFICATION_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.reason === "too_large" ? "Payload terlalu besar" : "Payload notifikasi tidak valid" },
      { status: bodyResult.reason === "too_large" ? 413 : 400 },
    );
  }

  const parsed = midtransNotificationSchema.safeParse(parseJsonText(bodyResult.text));
  if (!parsed.success) {
    return NextResponse.json({ error: "Payload notifikasi tidak valid" }, { status: 400 });
  }

  const notification = parsed.data;
  const validSignature = verifyMidtransSignature({
    order_id: notification.order_id,
    status_code: notification.status_code,
    gross_amount: notification.gross_amount,
    signature_key: notification.signature_key,
  });
  if (!validSignature) {
    console.warn("[midtrans] invalid signature for", notification.order_id);
    return NextResponse.json({ error: "Signature tidak valid" }, { status: 401 });
  }

  try {
    const isPaidNotification =
      notification.status_code === "200" &&
      (notification.transaction_status === "settlement" ||
        (notification.transaction_status === "capture" && notification.fraud_status === "accept"));

    if (notification.transaction_status === "capture" && notification.fraud_status === "challenge") {
      return NextResponse.json({ ok: true, ignored: "challenge" });
    }

    if (isPaidNotification) {
      const expectedAmount = Number(notification.gross_amount);
      if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
        return NextResponse.json({ error: "Nominal notifikasi tidak valid" }, { status: 400 });
      }

      const result = await markPaymentPaidByReference(notification.order_id, {
        actorName: "Midtrans Webhook",
        expectedAmount: Math.round(expectedAmount),
      });
      if (!result) {
        console.warn("[midtrans] payment reference not found", notification.order_id);
        return NextResponse.json({ ok: true, ignored: "unknown_reference" });
      }
      // Payment status, order status and the WhatsApp notification are handled
      // atomically in the repository so duplicate notifications are impossible.
      return NextResponse.json({ ok: true });
    }

    if (["expire", "cancel", "deny"].includes(notification.transaction_status)) {
      await expirePaymentByReference(notification.order_id);
      return NextResponse.json({ ok: true });
    }

    // pending / authorize / capture with fraud deny etc. — acknowledge without changing state.
    return NextResponse.json({ ok: true, ignored: notification.transaction_status });
  } catch (error) {
    if (error instanceof AppError) {
      console.warn("[midtrans] notification rejected", error.code);
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[midtrans] webhook processing failed", error);
    return NextResponse.json({ error: "Gagal memproses notifikasi" }, { status: 500 });
  }
}
