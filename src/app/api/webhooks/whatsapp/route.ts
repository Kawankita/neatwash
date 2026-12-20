import { NextResponse } from "next/server";
import { getEnv, isWhatsAppConfigured } from "@/lib/env";
import { parseJsonText, readTextBody } from "@/lib/http";
import { processIncomingWhatsAppBatch } from "@/lib/services/whatsapp-inbound";
import {
  parseWhatsAppWebhook,
  verifyWhatsAppChallengeToken,
  verifyWhatsAppSignature,
} from "@/lib/services/whatsapp";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;

/** GET: Meta WhatsApp Cloud API webhook verification. */
export async function GET(request: Request) {
  const env = getEnv();
  const url = new URL(request.url);

  if (env.NODE_ENV === "production" && !isWhatsAppConfigured(env)) {
    return new Response("Forbidden", { status: 403 });
  }

  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && verifyWhatsAppChallengeToken(token) && challenge) {
    return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

/**
 * POST /api/webhooks/whatsapp
 * Receives inbound Meta WhatsApp Cloud API messages, drives the Gemini CS
 * session, creates orders from confirmed structured JSON, and replies with the
 * active WhatsApp provider. (OpenWA delivers to /api/webhooks/openwa.)
 */
export async function POST(request: Request) {
  const bodyResult = await readTextBody(request, MAX_WEBHOOK_BODY_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.reason === "too_large" ? "Payload terlalu besar" : "Payload tidak valid" },
      { status: bodyResult.reason === "too_large" ? 413 : 400 },
    );
  }

  const rawBody = bodyResult.text;
  const signature = request.headers.get("x-hub-signature-256");

  if (!verifyWhatsAppSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Signature tidak valid" }, { status: 401 });
  }

  const payload = parseJsonText(rawBody);
  if (payload === null) {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  const messages = parseWhatsAppWebhook(payload);
  const processed = await processIncomingWhatsAppBatch(messages, "meta");
  return NextResponse.json({ received: true, processed });
}
