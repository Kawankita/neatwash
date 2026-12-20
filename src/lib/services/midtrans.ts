import "server-only";

import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { AppError } from "@/lib/errors";
import { getEnv, isMidtransConfigured } from "@/lib/env";

export interface QrisChargeResult {
  referenceId: string;
  qrString: string;
  qrisUrl: string | null;
  amount: number;
  isDemo: boolean;
}

interface MidtransChargeResponse {
  status_code?: string;
  status_message?: string;
  transaction_id?: string;
  order_id?: string;
  gross_amount?: string;
  qr_string?: string;
  actions?: { name?: string; method?: string; url?: string }[];
  error_messages?: string[];
}

function midtransBaseUrl(): string {
  const env = getEnv();
  return env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
}

/** Builds a scannable demo payload used only when Midtrans keys are absent. */
function buildDemoQrPayload(orderCode: string, referenceId: string, amount: number): string {
  const payload = `NEATWASH|DEMO-QRIS|${orderCode}|${referenceId}|${amount}`;
  return `00020101021226670016ID.NEATWASH.WWW0118${referenceId.slice(-18).padEnd(18, "0")}5204581253033605802ID5910NEATWASH6007JAKARTA5405${String(amount)}6304${createHash("sha256").update(payload).digest("hex").slice(0, 4).toUpperCase()}`;
}

/**
 * Creates a dynamic QRIS charge through Midtrans Core API.
 * In local/demo mode (no server key) a deterministic demo payload is returned
 * so the whole order → QRIS → paid flow remains testable offline.
 */
export async function createQrisCharge(params: {
  orderCode: string;
  amount: number;
  customerName?: string;
  customerPhone?: string;
}): Promise<QrisChargeResult> {
  const env = getEnv();
  const referenceId = `${params.orderCode}-${String(randomInt(0, 10000)).padStart(4, "0")}`;

  if (!isMidtransConfigured(env)) {
    return {
      referenceId,
      qrString: buildDemoQrPayload(params.orderCode, referenceId, params.amount),
      qrisUrl: null,
      amount: params.amount,
      isDemo: true,
    };
  }

  const serverKey = env.MIDTRANS_SERVER_KEY as string;
  const auth = Buffer.from(`${serverKey}:`).toString("base64");

  let response: Response;
  try {
    response = await fetch(`${midtransBaseUrl()}/v2/charge`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        payment_type: "qris",
        transaction_details: {
          order_id: referenceId,
          gross_amount: Math.round(params.amount),
        },
        customer_details: {
          first_name: params.customerName?.slice(0, 40) ?? "Pelanggan NeatWash",
          phone: params.customerPhone ?? undefined,
        },
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    console.error("[midtrans] network error", error instanceof Error ? error.message : "unknown");
    throw new AppError(
      "Tidak dapat terhubung ke Midtrans. Periksa koneksi server lalu coba lagi.",
      { code: "midtrans_network", status: 502 },
    );
  }

  const payload = (await response.json().catch(() => null)) as MidtransChargeResponse | null;
  if (!response.ok || !payload || !["200", "201"].includes(payload.status_code ?? "")) {
    const detail = payload?.error_messages?.join(", ") ?? payload?.status_message ?? `HTTP ${response.status}`;
    console.error("[midtrans] charge rejected", detail);
    throw new AppError(
      "Midtrans menolak pembuatan tagihan QRIS. Periksa konfigurasi Midtrans lalu coba lagi.",
      { code: "midtrans_rejected", status: 502 },
    );
  }

  const qrisAction = payload.actions?.find((action) => action.name === "generate-qr-code");
  const qrString = payload.qr_string ?? qrisAction?.url ?? payload.order_id ?? referenceId;
  const qrisUrl = qrisAction?.url ?? null;

  return {
    referenceId: payload.order_id ?? referenceId,
    qrString,
    qrisUrl,
    amount: params.amount,
    isDemo: false,
  };
}

interface MidtransStatusResponse {
  status_code?: string;
  status_message?: string;
  transaction_id?: string;
  order_id?: string;
  gross_amount?: string;
  transaction_status?: string;
  fraud_status?: string;
  settlement_time?: string;
}

export interface MidtransTransactionStatus {
  orderId: string;
  statusCode: string;
  transactionStatus: string;
  fraudStatus: string | null;
  grossAmount: string;
  transactionId: string | null;
  settlementTime: string | null;
}

/**
 * Reads the authoritative transaction status from Midtrans.
 * Returns null when Midtrans has no transaction for the reference (HTTP 404).
 */
export async function getMidtransTransactionStatus(
  orderId: string,
): Promise<MidtransTransactionStatus | null> {
  const env = getEnv();
  if (!isMidtransConfigured(env)) return null;

  const auth = Buffer.from(`${env.MIDTRANS_SERVER_KEY as string}:`).toString("base64");
  let response: Response;
  try {
    response = await fetch(`${midtransBaseUrl()}/v2/${encodeURIComponent(orderId)}/status`, {
      headers: { Accept: "application/json", Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("[midtrans] status network error", error instanceof Error ? error.message : "unknown");
    throw new AppError("Tidak dapat menghubungi Midtrans untuk memeriksa status pembayaran.", {
      code: "midtrans_network",
      status: 502,
    });
  }

  const payload = (await response.json().catch(() => null)) as MidtransStatusResponse | null;
  if (!payload) return null;
  if (response.status === 404 || payload.status_code === "404") return null;
  if (!response.ok) {
    console.error("[midtrans] status rejected", payload.status_message ?? `HTTP ${response.status}`);
    throw new AppError("Midtrans menolak pengecekan status pembayaran.", {
      code: "midtrans_rejected",
      status: 502,
    });
  }
  if (!payload.transaction_status) return null;

  return {
    orderId: payload.order_id ?? orderId,
    statusCode: payload.status_code ?? String(response.status),
    transactionStatus: payload.transaction_status,
    fraudStatus: payload.fraud_status ?? null,
    grossAmount: payload.gross_amount ?? "0",
    transactionId: payload.transaction_id ?? null,
    settlementTime: payload.settlement_time ?? null,
  };
}

/**
 * Midtrans signature: SHA512(order_id + status_code + gross_amount + ServerKey).
 */
export function verifyMidtransSignature(input: {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
}): boolean {
  const env = getEnv();
  if (!env.MIDTRANS_SERVER_KEY) return false;
  const expected = createHash("sha512")
    .update(`${input.order_id}${input.status_code}${input.gross_amount}${env.MIDTRANS_SERVER_KEY}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(input.signature_key.toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}
