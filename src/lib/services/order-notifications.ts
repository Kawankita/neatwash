import "server-only";

import type { Order, OrderStatus } from "@/lib/types";
import { publicSiteUrl } from "@/lib/public-url";
import { sendWhatsAppText, type WhatsAppSendResult } from "@/lib/services/whatsapp";
import { ORDER_STATUS_LABEL, formatNumber, formatRupiah, normalizePhoneNumber } from "@/lib/utils";

function trackingLink(): string {
  return `${publicSiteUrl()}/#tracking`;
}

function greetingName(order: Order): string {
  const name = order.customer?.name?.trim();
  return name ? `Kak ${name}` : "Kak";
}

function quantitySummary(order: Order): string {
  const qty = order.actual_qty ?? order.estimated_qty;
  const unit = order.service?.unit ?? "kg";
  return `${formatNumber(qty)} ${unit}`;
}

/**
 * Sends a WhatsApp notification to the order's customer. Never throws so DB
 * mutations never fail just because the WhatsApp gateway is temporarily down.
 */
async function sendOrderMessage(order: Order, body: string): Promise<WhatsAppSendResult> {
  const phone = order.customer?.phone_number;
  if (!phone) return { sent: false, skipped: true, error: "Nomor pelanggan tidak tersedia" };
  try {
    const result = await sendWhatsAppText(normalizePhoneNumber(phone), body);
    if (!result.sent && !result.skipped) {
      console.warn(`[notify] WhatsApp gagal untuk ${order.order_code}: ${result.error ?? "unknown"}`);
    }
    return result;
  } catch (error) {
    console.error(
      `[notify] error mengirim WhatsApp untuk ${order.order_code}`,
      error instanceof Error ? error.message : "unknown",
    );
    return { sent: false, error: "Gagal mengirim WhatsApp" };
  }
}

function buildStatusChangeMessage(order: Order, weightChanged: boolean): string {
  const name = greetingName(order);
  const code = order.order_code;

  if (order.order_status === "completed") {
    return [
      `Halo ${name}, pesanan NeatWash *${code}* sudah *selesai* dan telah diantar. 🎉`,
      "",
      "Terima kasih sudah mempercayakan cucian Kakak kepada NeatWash!",
      "Kami tunggu pesanan laundry berikutnya ya, Kak — sampai jumpa lagi di NeatWash. 🧺",
      "",
      `Lihat riwayat pesanan: ${trackingLink()}`,
    ].join("\n");
  }

  if (order.order_status === "cancelled") {
    return [
      `Halo ${name}, pesanan NeatWash *${code}* telah *dibatalkan*.`,
      "Jika pembatalan ini tidak sesuai atau Kakak butuh bantuan, silakan balas pesan ini ya.",
      "",
      `Cek status pesanan: ${trackingLink()}`,
    ].join("\n");
  }

  const lines: string[] = [
    `Halo ${name}, ada kabar terbaru untuk pesanan NeatWash *${code}*.`,
    "",
  ];

  switch (order.order_status) {
    case "pending_confirmation":
      lines.push("Pesanan Kakak sedang menunggu konfirmasi tim kami.");
      break;
    case "pickup_scheduled":
      lines.push(
        "Pesanan sudah dikonfirmasi dan dijadwalkan untuk penjemputan. Kurir kami akan menghubungi Kakak sebelum tiba.",
      );
      break;
    case "picked_up":
      lines.push("Cucian sudah dijemput oleh kurir kami dan sedang dibawa ke outlet untuk ditimbang.");
      break;
    case "weighed":
      lines.push("Cucian Kakak sudah ditimbang oleh tim kami.");
      break;
    case "awaiting_payment":
      lines.push(
        order.payment_method === "QRIS"
          ? "Pesanan Kakak menunggu pembayaran. Silakan selesaikan pembayaran QRIS yang dikirim ke WhatsApp ini."
          : "Pesanan Kakak menunggu pembayaran COD saat pengantaran.",
      );
      break;
    case "in_process":
      lines.push("Cucian Kakak sedang diproses (dicuci) oleh tim NeatWash.");
      break;
    case "delivering":
      lines.push(
        "Cucian Kakak sudah selesai dan sedang dalam perjalanan diantar oleh kurir kami. Mohon siapkan penerimaan ya.",
      );
      break;
    default:
      lines.push(`Status pesanan Kakak sekarang: ${ORDER_STATUS_LABEL[order.order_status]}.`);
  }

  const showWeight = order.order_status === "weighed" || weightChanged;
  if (showWeight) {
    lines.push(
      "",
      `Berat/jumlah aktual: *${quantitySummary(order)}*`,
      `Total tagihan: *${formatRupiah(order.total_amount)}*`,
    );
    if (order.order_status === "weighed" && order.payment_status !== "paid") {
      lines.push(
        order.payment_method === "QRIS"
          ? "Tagihan QRIS akan segera kami kirimkan ke WhatsApp ini."
          : "Pembayaran dapat dilakukan tunai (COD) saat pengantaran.",
      );
    }
  }

  lines.push(
    "",
    `Status pesanan: *${ORDER_STATUS_LABEL[order.order_status]}*`,
    `Lacak pesanan: ${trackingLink()}`,
  );

  return lines.join("\n");
}

function buildWeightUpdateMessage(order: Order): string {
  return [
    `Halo ${greetingName(order)}, berat/jumlah aktual untuk pesanan NeatWash *${order.order_code}* sudah diperbarui.`,
    "",
    `Berat/jumlah aktual: *${quantitySummary(order)}*`,
    `Total tagihan: *${formatRupiah(order.total_amount)}*`,
    `Status pesanan: *${ORDER_STATUS_LABEL[order.order_status]}*`,
    "",
    `Lacak pesanan: ${trackingLink()}`,
  ].join("\n");
}

/**
 * Called after an admin order update (status and/or actual weight changed).
 * Sends exactly one message per real change; no-op for note/courier-only edits.
 */
export async function notifyOrderUpdated(
  order: Order,
  options: { previousStatus: OrderStatus; weightChanged?: boolean },
): Promise<WhatsAppSendResult | null> {
  const statusChanged = order.order_status !== options.previousStatus;
  const weightChanged = Boolean(options.weightChanged);
  if (!statusChanged && !weightChanged) return null;

  const body = statusChanged
    ? buildStatusChangeMessage(order, weightChanged)
    : buildWeightUpdateMessage(order);
  return sendOrderMessage(order, body);
}

/**
 * Called when a COD or QRIS payment becomes paid for the first time.
 * Includes the new order status when payment triggers the in-process step.
 */
export async function notifyPaymentReceived(
  order: Order,
  options: { method: "COD" | "QRIS"; previousStatus?: OrderStatus | null },
): Promise<WhatsAppSendResult> {
  const methodLabel = options.method === "COD" ? "COD (tunai)" : "QRIS";
  const statusChanged = Boolean(options.previousStatus && options.previousStatus !== order.order_status);

  const lines = [
    `Halo ${greetingName(order)}, pembayaran ${methodLabel} untuk pesanan *${order.order_code}* sebesar *${formatRupiah(order.total_amount)}* sudah kami terima. ✅`,
    "",
  ];

  if (statusChanged) {
    lines.push(`Status pesanan diperbarui menjadi *${ORDER_STATUS_LABEL[order.order_status]}*.`);
  } else {
    lines.push(`Status pesanan: *${ORDER_STATUS_LABEL[order.order_status]}*.`);
  }

  if (order.order_status === "in_process") {
    lines.push("Cucian Kakak sedang kami proses. Kami akan mengabari lagi saat cucian siap diantar.");
  } else if (order.order_status === "delivering") {
    lines.push("Cucian Kakak sedang dalam perjalanan diantar oleh kurir kami.");
  } else if (order.order_status === "completed") {
    lines.push("Pesanan sudah selesai. Terima kasih sudah menggunakan NeatWash!");
  }

  lines.push(
    order.order_status === "completed" ? "" : "Terima kasih sudah menggunakan NeatWash!",
    "",
    `Lacak pesanan: ${trackingLink()}`,
  );

  return sendOrderMessage(order, lines.join("\n"));
}

/** Sends the QRIS bill details to the customer right after a bill is issued. */
export async function notifyQrisBillIssued(
  order: Order,
  bill: { amount: number; qrisUrl: string | null; isDemo: boolean },
): Promise<WhatsAppSendResult> {
  const lines = [
    `Halo ${greetingName(order)}, berikut tagihan QRIS untuk pesanan *${order.order_code}*.`,
    `Layanan: ${order.service?.name ?? "Laundry"}`,
    `Total tagihan: *${formatRupiah(bill.amount)}*`,
    bill.qrisUrl ? `Buka QR pembayaran: ${bill.qrisUrl}` : null,
    bill.isDemo
      ? "Mode demo: tagihan ini hanya untuk pengujian lokal dan tidak terhubung ke Midtrans."
      : "Scan QR dari tautan di atas memakai aplikasi e-wallet atau mobile banking. Status pembayaran dan pesanan otomatis diperbarui setelah pembayaran diterima.",
    `Status pesanan: *${ORDER_STATUS_LABEL[order.order_status]}*`,
    "",
    `Lacak pesanan: ${trackingLink()}`,
  ].filter((line): line is string => Boolean(line));

  return sendOrderMessage(order, lines.join("\n"));
}
