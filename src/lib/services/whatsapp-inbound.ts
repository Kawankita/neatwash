import "server-only";

import {
  createOrderFromAi,
  getChatSession,
  getServices,
  resetChatSession,
  saveChatSession,
} from "@/lib/db/repository";
import { aiOrderSchema, aiTurnSchema } from "@/lib/schemas/ai-order";
import { buildOrderCreatedMessage, generateCsTurn } from "@/lib/services/gemini-cs";
import { sendWhatsAppText, type IncomingWhatsAppMessage } from "@/lib/services/whatsapp";
import type { ChatMessage } from "@/lib/types";
import { normalizePhoneNumber } from "@/lib/utils";

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MESSAGE_DEDUPE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_TRACKED_MESSAGE_IDS = 5000;

interface WhatsAppDedupeGlobal {
  __neatwashWaProcessed?: Map<string, number>;
}

const dedupeStore = globalThis as unknown as WhatsAppDedupeGlobal;
const processedMessageIds = (dedupeStore.__neatwashWaProcessed ??= new Map<string, number>());

function pruneProcessedMessages(now: number) {
  for (const [id, seenAt] of processedMessageIds) {
    if (now - seenAt > MESSAGE_DEDUPE_TTL_MS) processedMessageIds.delete(id);
  }
  while (processedMessageIds.size >= MAX_TRACKED_MESSAGE_IDS) {
    const oldest = processedMessageIds.keys().next().value;
    if (oldest === undefined) break;
    processedMessageIds.delete(oldest);
  }
}

interface IncomingMessageInput {
  from: string;
  text: string | null;
  contactName: string | null;
  replyChatId?: string | null;
}

async function processIncomingMessage(input: IncomingMessageInput): Promise<void> {
  const phone = normalizePhoneNumber(input.from);
  const sendReply = (body: string) =>
    sendWhatsAppText(phone, body, input.replyChatId ? { chatId: input.replyChatId } : undefined);

  if (!input.text?.trim()) {
    await sendReply(
      "Maaf Kak, saat ini kami hanya bisa memproses pesan teks. Silakan ketik kebutuhan laundry Kakak ya.",
    );
    return;
  }

  const now = new Date();
  let session = await getChatSession(phone);
  if (session && now.getTime() - new Date(session.updated_at).getTime() > SESSION_TTL_MS) {
    await resetChatSession(phone);
    session = null;
  }

  const history: ChatMessage[] = session?.messages ?? [];
  const services = await getServices({ activeOnly: true });
  if (services.length === 0) {
    await sendReply("Mohon maaf, layanan NeatWash sedang tidak tersedia. Silakan hubungi kami kembali nanti.");
    return;
  }

  const turn = await generateCsTurn({
    phoneNumber: phone,
    customerName: input.contactName,
    message: input.text.trim(),
    history,
    services,
  });
  const validatedTurn = aiTurnSchema.safeParse(turn);
  const safeTurn = validatedTurn.success
    ? validatedTurn.data
    : { reply: "Maaf Kak, sepertinya ada kendala teknis. Boleh diulang permintaannya?", order: null };

  const userMessage: ChatMessage = {
    role: "user",
    content: input.text.trim(),
    created_at: now.toISOString(),
  };
  const assistantMessage: ChatMessage = {
    role: "assistant",
    content: safeTurn.reply,
    created_at: new Date().toISOString(),
  };

  // Only trust a complete order object after a second, strict Zod validation.
  if (safeTurn.order) {
    const orderParsed = aiOrderSchema.safeParse(safeTurn.order);
    const service = orderParsed.success
      ? services.find((item) => item.id === orderParsed.data.service_id)
      : undefined;

    if (orderParsed.success && service) {
      const draft = orderParsed.data;
      const normalizedDraft = { ...draft, no_hp: phone };
      const order = await createOrderFromAi(normalizedDraft);
      await resetChatSession(phone);
      const confirmation = buildOrderCreatedMessage({
        orderCode: order.order_code,
        customerName: draft.nama,
        serviceName: service.name,
        estimatedQty: draft.estimated_qty,
        unit: service.unit,
        totalAmount: Math.round(draft.estimated_qty * service.price_per_unit),
        pickupSchedule: draft.pickup_schedule,
        paymentMethod: draft.payment_method,
      });
      await sendReply(confirmation);
      return;
    }

    // AI claimed a complete order but data was invalid: ask a clarifying question instead.
    const clarification =
      "Sebelum saya buatkan pesanan, boleh dicek lagi data berikut: nama lengkap, alamat lengkap, layanan yang dipilih, perkiraan berat/jumlah, jadwal jemput, dan metode bayar (COD/QRIS)?";
    await saveChatSession(phone, [...history, userMessage, { ...assistantMessage, content: clarification }]);
    await sendReply(clarification);
    return;
  }

  await saveChatSession(phone, [...history, userMessage, assistantMessage]);
  await sendReply(safeTurn.reply);
}

/**
 * Processes parsed inbound messages with in-memory idempotency (webhooks are
 * delivered at-least-once) and replies through the active WhatsApp provider.
 */
export async function processIncomingWhatsAppBatch(
  messages: IncomingWhatsAppMessage[],
  dedupePrefix: string,
): Promise<number> {
  const now = Date.now();
  pruneProcessedMessages(now);

  let processed = 0;
  for (const message of messages) {
    const dedupeKey = `${dedupePrefix}:${message.id}`;
    // Retried deliveries must not trigger duplicate AI replies or orders.
    if (processedMessageIds.has(dedupeKey)) continue;
    processedMessageIds.set(dedupeKey, now);
    processed += 1;

    try {
      await processIncomingMessage({
        from: message.from,
        text: message.text,
        contactName: message.contactName,
        replyChatId: message.replyChatId,
      });
    } catch (error) {
      console.error("[whatsapp] failed to process message", message.id, error);
      await sendWhatsAppText(
        message.from,
        "Maaf Kak, sistem kami sedang mengalami kendala saat memproses pesan. Silakan coba kirim ulang beberapa saat lagi ya.",
        message.replyChatId ? { chatId: message.replyChatId } : undefined,
      ).catch(() => undefined);
    }
  }
  return processed;
}
