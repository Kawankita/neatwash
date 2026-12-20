import "server-only";

import type { Order } from "@/lib/types";
import {
  expirePaymentByReference,
  getOrderById,
  markPaymentPaidByReference,
} from "@/lib/db/repository";
import { errorMessage } from "@/lib/errors";
import { getMidtransTransactionStatus } from "@/lib/services/midtrans";

export interface MidtransReconcileResult {
  order: Order | null;
  checked: number;
  paid: number;
  expired: number;
  errors: string[];
}

/**
 * Reconciles unpaid/expired QRIS references against Midtrans.
 * Useful when a webhook is missed (e.g. notification URL not configured yet)
 * or when a customer pays an older bill after a newer one was issued.
 */
export async function reconcileMidtransOrder(orderId: string): Promise<MidtransReconcileResult> {
  const order = await getOrderById(orderId);
  if (!order) return { order: null, checked: 0, paid: 0, expired: 0, errors: [] };

  const candidates = (order.payments ?? [])
    .filter(
      (payment) =>
        payment.provider === "midtrans" &&
        Boolean(payment.reference_id) &&
        payment.status !== "paid",
    )
    .slice(0, 10);

  let checked = 0;
  let paid = 0;
  let expired = 0;
  const errors: string[] = [];

  for (const payment of candidates) {
    const referenceId = payment.reference_id;
    if (!referenceId) continue;

    checked += 1;
    try {
      const status = await getMidtransTransactionStatus(referenceId);
      if (!status) continue;

      if (isMidtransPaidStatus(status.transactionStatus, status.fraudStatus)) {
        const result = await markPaymentPaidByReference(referenceId, {
          actorName: "Sinkronisasi Midtrans",
          expectedAmount: payment.amount,
        });
        if (result?.changed) paid += 1;
        continue;
      }

      if (["expire", "cancel", "deny"].includes(status.transactionStatus)) {
        await expirePaymentByReference(referenceId);
        expired += 1;
      }
    } catch (error) {
      errors.push(`${referenceId}: ${errorMessage(error, "Gagal memeriksa status.")}`);
    }
  }

  const updated = await getOrderById(orderId);
  return { order: updated, checked, paid, expired, errors };
}

export function isMidtransPaidStatus(transactionStatus: string, fraudStatus: string | null): boolean {
  return (
    transactionStatus === "settlement" ||
    (transactionStatus === "capture" && fraudStatus === "accept")
  );
}
