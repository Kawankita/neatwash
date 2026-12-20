import { NextResponse } from "next/server";
import { parseJsonText, readTextBody } from "@/lib/http";
import { processIncomingWhatsAppBatch } from "@/lib/services/whatsapp-inbound";
import { parseOpenWaWebhook, verifyOpenWaSignature } from "@/lib/services/whatsapp";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;

/**
 * POST /api/webhooks/openwa
 * Receives OpenWA `message.received` webhook deliveries, verifies the
 * X-OpenWA-Signature HMAC over the raw JSON body, and feeds direct-chat text
 * messages to the same Gemini CS / order pipeline as the Meta webhook.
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
  const signature = request.headers.get("x-openwa-signature");

  if (!verifyOpenWaSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Signature tidak valid" }, { status: 401 });
  }

  const payload = parseJsonText(rawBody);
  if (payload === null) {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  const messages = parseOpenWaWebhook(payload);
  const processed = await processIncomingWhatsAppBatch(messages, "openwa");
  return NextResponse.json({ received: true, processed });
}
