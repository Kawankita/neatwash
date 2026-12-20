import type { Order } from "@/lib/types";

/**
 * Compact signature of the order fields shown in admin views. Used to tell
 * whether a polled/refreshed order actually differs before replacing state.
 */
export function orderSnapshot(order: Order): string {
  return JSON.stringify([
    order.id,
    order.order_status,
    order.payment_status,
    order.payment_method,
    order.actual_qty,
    order.estimated_qty,
    order.total_amount,
    order.notes,
    order.pickup_schedule,
    order.updated_at,
    order.customer?.name,
    order.customer?.phone_number,
    order.customer?.address,
    order.service?.name,
    order.service?.price_per_unit,
    order.service?.unit,
    (order.payments ?? []).map((payment) => [
      payment.id,
      payment.status,
      payment.paid_at,
      payment.amount,
      payment.reference_id,
      payment.qris_url,
      Boolean(payment.qr_string),
    ]),
    (order.audit_logs ?? []).map((log) => [log.id, log.action, log.old_value, log.new_value, log.created_at]),
  ]);
}
