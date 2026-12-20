import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { getEnv, isWhatsAppConfigured, type AppEnv } from "@/lib/env";
import { normalizePhoneNumber } from "@/lib/utils";

const GRAPH_API_VERSION = "v21.0";

export interface WhatsAppSendResult {
  sent: boolean;
  skipped?: boolean;
  messageId?: string;
  error?: string;
}

export interface WhatsAppSendOptions {
  /** OpenWA chat JID from the inbound message (e.g. `628123@c.us` or `...@lid`). Ignored by Meta. */
  chatId?: string | null;
}

/**
 * Sends a plain text message through the active provider (WhatsApp Cloud API or
 * the self-hosted OpenWA gateway).
 * Never throws: webhook handlers should still succeed if delivery fails.
 */
export async function sendWhatsAppText(
  to: string,
  body: string,
  options: WhatsAppSendOptions = {},
): Promise<WhatsAppSendResult> {
  const env = getEnv();
  if (!isWhatsAppConfigured(env)) {
    return {
      sent: false,
      skipped: true,
      error:
        env.WHATSAPP_PROVIDER === "openwa"
          ? "OpenWA gateway belum dikonfigurasi"
          : "WhatsApp Cloud API belum dikonfigurasi",
    };
  }

  const recipient = normalizePhoneNumber(to);
  if (env.WHATSAPP_PROVIDER === "openwa") {
    return sendOpenWaText(env, recipient, body, options);
  }
  return sendMetaText(env, recipient, body);
}

async function sendMetaText(
  env: AppEnv,
  recipient: string,
  body: string,
): Promise<WhatsAppSendResult> {
  if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    return { sent: false, skipped: true, error: "WhatsApp Cloud API belum dikonfigurasi" };
  }

  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: { preview_url: false, body: body.slice(0, 4096) },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    const payload = (await response.json().catch(() => null)) as
      | { messages?: { id?: string }[]; error?: { message?: string } }
      | null;

    if (!response.ok) {
      console.error("[whatsapp] send failed", response.status, payload?.error?.message ?? "unknown error");
      return { sent: false, error: payload?.error?.message ?? `HTTP ${response.status}` };
    }
    return { sent: true, messageId: payload?.messages?.[0]?.id };
  } catch (error) {
    console.error("[whatsapp] network error", error instanceof Error ? error.message : "unknown");
    return { sent: false, error: "Gagal menghubungi WhatsApp Cloud API" };
  }
}

async function sendOpenWaText(
  env: AppEnv,
  recipient: string,
  body: string,
  options: WhatsAppSendOptions,
): Promise<WhatsAppSendResult> {
  if (!env.OPENWA_BASE_URL || !env.OPENWA_API_KEY || !env.OPENWA_SESSION_ID) {
    return { sent: false, skipped: true, error: "OpenWA gateway belum dikonfigurasi" };
  }

  const baseUrl = env.OPENWA_BASE_URL.replace(/\/+$/, "");
  const sessionId = encodeURIComponent(env.OPENWA_SESSION_ID);
  const chatId = options.chatId?.trim() || `${recipient}@c.us`;

  try {
    const response = await fetch(`${baseUrl}/api/sessions/${sessionId}/messages/send-text`, {
      method: "POST",
      headers: {
        "X-API-Key": env.OPENWA_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chatId,
        text: body.slice(0, 4096),
        linkPreview: false,
      }),
      // OpenWA may add a humanising typing pause (up to ~5s by default).
      signal: AbortSignal.timeout(20_000),
    });

    const payload = (await response.json().catch(() => null)) as
      | {
          messageId?: string;
          message?: string | string[];
          error?: string | { message?: string };
          code?: string;
        }
      | null;

    if (!response.ok) {
      const rawDetail =
        typeof payload?.error === "string"
          ? payload.error
          : Array.isArray(payload?.error)
            ? payload.error.join(", ")
            : payload?.error?.message ?? payload?.message ?? "unknown error";
      const detail = Array.isArray(rawDetail) ? rawDetail.join(", ") : rawDetail;
      console.error("[whatsapp:openwa] send failed", response.status, payload?.code ?? "", detail);
      return { sent: false, error: detail || `HTTP ${response.status}` };
    }
    return { sent: true, messageId: payload?.messageId };
  } catch (error) {
    console.error("[whatsapp:openwa] network error", error instanceof Error ? error.message : "unknown");
    return { sent: false, error: "Gagal menghubungi OpenWA" };
  }
}

/**
 * Compares the webhook verification token in constant time. The default token
 * is public knowledge, so production deployments that enable WhatsApp must
 * configure a private WHATSAPP_VERIFY_TOKEN.
 */
export function verifyWhatsAppChallengeToken(token: string | null): boolean {
  if (!token) return false;
  const env = getEnv();
  const a = createHash("sha256").update(token, "utf8").digest();
  const b = createHash("sha256").update(env.WHATSAPP_VERIFY_TOKEN, "utf8").digest();
  return timingSafeEqual(a, b);
}

/** Verifies Meta's X-Hub-Signature-256 header against the raw request body. */
export function verifyWhatsAppSignature(rawBody: string, signatureHeader: string | null): boolean {
  const env = getEnv();
  if (!env.WHATSAPP_APP_SECRET) {
    // Without an app secret we cannot verify. Unsigned demo webhooks are only
    // accepted in local development while WhatsApp is not configured;
    // production always fails closed.
    return env.NODE_ENV !== "production" && !isWhatsAppConfigured(env);
  }
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const expected = `sha256=${createHmac("sha256", env.WHATSAPP_APP_SECRET).update(rawBody, "utf8").digest("hex")}`;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Verifies OpenWA's X-OpenWA-Signature header (`sha256=<hex>` HMAC over the
 * raw JSON body using the webhook secret). Always fails closed when the secret
 * is not configured.
 */
export function verifyOpenWaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const env = getEnv();
  if (!env.OPENWA_WEBHOOK_SECRET) return false;
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const expected = `sha256=${createHmac("sha256", env.OPENWA_WEBHOOK_SECRET).update(rawBody, "utf8").digest("hex")}`;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface IncomingWhatsAppMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text: string | null;
  contactName: string | null;
  /** Original OpenWA chat JID used when replying. Unset for Meta. */
  replyChatId?: string | null;
}

interface WhatsAppWebhookPayload {
  object?: string;
  entry?: {
    changes?: {
      field?: string;
      value?: {
        contacts?: { profile?: { name?: string }; wa_id?: string }[];
        messages?: {
          from?: string;
          id?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
          interactive?: {
            button_reply?: { title?: string };
            list_reply?: { title?: string };
          };
        }[];
      };
    }[];
  }[];
}

/** Extracts inbound user messages, ignoring status callbacks and non-text events. */
export function parseWhatsAppWebhook(payload: unknown): IncomingWhatsAppMessage[] {
  const data = payload as WhatsAppWebhookPayload | null;
  if (!data || data.object !== "whatsapp_business_account") return [];

  const results: IncomingWhatsAppMessage[] = [];
  for (const entry of data.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value?.messages?.length) continue;
      const contactName = value.contacts?.[0]?.profile?.name ?? null;
      for (const message of value.messages) {
        if (!message.from || !message.id) continue;
        const text =
          message.type === "text"
            ? (message.text?.body ?? null)
            : message.type === "interactive"
              ? (message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title ?? null)
              : null;
        results.push({
          from: message.from,
          id: message.id,
          timestamp: message.timestamp ?? "",
          type: message.type ?? "unknown",
          text,
          contactName,
        });
      }
    }
  }
  return results;
}

interface OpenWaWebhookPayload {
  event?: string;
  timestamp?: string;
  sessionId?: string;
  idempotencyKey?: string;
  deliveryId?: string;
  data?: {
    id?: string;
    chatId?: string;
    from?: string;
    to?: string;
    body?: string;
    type?: string;
    timestamp?: number | string;
    fromMe?: boolean;
    isGroup?: boolean;
    isStatusBroadcast?: boolean;
    senderPhone?: string | null;
    contact?: { name?: string; pushName?: string };
    button?: { id?: string; text?: string };
  };
}

const OPENWA_NON_CONVERSATION_TYPES = new Set([
  "revoked",
  "call",
  "masked",
  "unknown",
  "protocol",
  "order",
  "product",
]);

/**
 * Extracts inbound direct-chat messages from an OpenWA `message.received` webhook.
 * Groups, statuses/broadcasts, own messages, unresolved `@lid` senders and
 * non-conversation events are ignored so the bot never replies into the wrong chat.
 */
export function parseOpenWaWebhook(payload: unknown): IncomingWhatsAppMessage[] {
  const body = payload as OpenWaWebhookPayload | null;
  if (!body || body.event !== "message.received") return [];
  const data = body.data;
  if (!data || data.fromMe === true) return [];

  const rawChatId =
    typeof data.chatId === "string" && data.chatId
      ? data.chatId
      : typeof data.from === "string"
        ? data.from
        : "";
  const rawSender = typeof data.from === "string" && data.from ? data.from : rawChatId;
  if (!rawChatId || !rawSender) return [];
  if (data.isGroup === true || data.isStatusBroadcast === true) return [];
  if (
    rawChatId === "status@broadcast" ||
    /@(g\.us|broadcast|newsletter)$/i.test(rawChatId) ||
    /@(broadcast|newsletter)$/i.test(rawSender)
  ) {
    return [];
  }

  // Prefer the resolved phone number (OpenWA RESOLVE_LID_TO_PHONE=true). An
  // unresolved privacy id is not a phone number and cannot be used for orders.
  const senderDigits = typeof data.senderPhone === "string" ? data.senderPhone.replace(/\D/g, "") : "";
  let from: string;
  if (senderDigits.length >= 6) {
    from = senderDigits;
  } else if (/@lid$/i.test(rawSender)) {
    return [];
  } else {
    from = rawSender;
  }

  const id =
    (typeof data.id === "string" && data.id) ||
    (typeof body.idempotencyKey === "string" && body.idempotencyKey) ||
    (typeof body.deliveryId === "string" && body.deliveryId) ||
    "";
  if (!id) return [];

  const type = typeof data.type === "string" && data.type ? data.type : "unknown";
  if (OPENWA_NON_CONVERSATION_TYPES.has(type)) return [];

  const text =
    type === "text"
      ? typeof data.body === "string"
        ? data.body
        : null
      : typeof data.button?.text === "string"
        ? data.button.text
        : null;

  const contactName =
    (typeof data.contact?.pushName === "string" && data.contact.pushName.trim()) ||
    (typeof data.contact?.name === "string" && data.contact.name.trim()) ||
    null;

  const timestamp =
    data.timestamp !== undefined && data.timestamp !== null
      ? String(data.timestamp)
      : (body.timestamp ?? "");

  return [
    {
      from,
      id,
      timestamp,
      type,
      text,
      contactName,
      replyChatId: rawChatId,
    },
  ];
}
