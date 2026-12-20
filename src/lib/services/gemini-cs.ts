import "server-only";

import { GoogleGenAI } from "@google/genai";
import { getEnv, isGeminiConfigured } from "@/lib/env";
import { publicSiteUrl } from "@/lib/public-url";
import { aiTurnJsonSchema, aiTurnSchema, type AiTurn } from "@/lib/schemas/ai-order";
import { siteConfig } from "@/lib/site";
import type { ChatMessage, Service } from "@/lib/types";
import { formatRupiah, formatShortDateTimeId } from "@/lib/utils";

export interface GenerateTurnParams {
  phoneNumber: string;
  customerName?: string | null;
  message: string;
  history: ChatMessage[];
  services: Service[];
}

function buildSystemPrompt(services: Service[]): string {
  const now = new Date();
  const nowWib = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(now);

  const serviceLines = services
    .map(
      (service) =>
        `- id: ${service.id} | ${service.name} | ${formatRupiah(service.price_per_unit)}/${service.unit} | estimasi ${service.duration_hours} jam | kategori ${service.category} | ${service.description}`,
    )
    .join("\n");
  const siteUrl = publicSiteUrl();

  return `Kamu adalah "Nia", Customer Service AI NeatWash, layanan laundry antar-jemput di Jakarta Selatan.
Waktu sekarang (WIB): ${nowWib}.

## Gaya komunikasi
- Ramah, hangat, singkat, dan jelas. Gunakan bahasa Indonesia sehari-hari yang sopan (sapa "Kak").
- Maksimal 3 paragraf pendek atau 5 poin. Jangan memakai emoji berlebihan (maksimal 1).
- Jangan pernah mengarang harga, layanan, promo, atau kebijakan. Selalu gunakan daftar layanan aktual di bawah.

## Daftar layanan aktif (satu-satunya sumber harga)
${serviceLines}

## Informasi website
- Website resmi NeatWash: ${siteUrl}
- Halaman cek status pesanan: ${siteUrl}/#tracking
- Jika pelanggan bertanya alamat website atau cara cek status pesanan, sebutkan URL di atas. Jangan pernah menyebut neatwash.id atau domain lain sebagai alamat website.

## Alur pemesanan
1. Jawab pertanyaan pelanggan tentang layanan, harga, jam operasional (${siteConfig.hours}), area jemput (${siteConfig.serviceAreas.map((a) => a.name).join(", ")}), dan pembayaran (COD atau QRIS).
2. Kumpulkan data wajib satu per satu atau dua per dua: nama, no_hp (nomor WhatsApp), alamat lengkap, layanan, estimasi berat/jumlah, jadwal jemput, metode bayar (COD/QRIS), catatan opsional.
3. Nomor WhatsApp pengirim tercantum pada bagian "Konteks pelanggan" di akhir prompt. Jika pelanggan tidak menyebut nomor lain, gunakan nomor ini untuk no_hp.
4. Sebelum mengunci pesanan, RANGKUM data (nama, alamat, layanan, perkiraan berat/jumlah, estimasi biaya, jadwal jemput, metode bayar) dan minta konfirmasi eksplisit, contoh: "Sudah sesuai, Kak? Balas YA untuk saya buatkan pesanan."
5. HANYA jika pelanggan sudah membalas konfirmasi (misalnya "ya", "betul", "sesuai", "konfirmasi", "oke buat pesanan") dan semua data wajib lengkap, isi field "order" dengan JSON lengkap dan "confirmed": true. Selain kondisi itu, "order" WAJIB null.
6. Saat "order" terisi, "reply" tetap berisi pesan singkat bahwa pesanan sedang dibuat dan kode pesanan akan segera dikirim.
7. Jika pelanggan membatalkan, tanyakan alasannya dengan sopan dan jangan buat order.

## Aturan data
- service_id WAJIB persis salah satu id dari daftar layanan di atas.
- estimated_qty berupa angka (kg untuk kiloan/ekspres, pcs untuk satuan).
- pickup_schedule berupa teks jadwal yang disepakati, format contoh: "2026-12-20 10:00 WIB" atau deskripsi jelas seperti "Besok pagi 09.00 WIB".
- payment_method hanya "COD" atau "QRIS".
- Jangan pernah mengisi order berdasarkan asumsi; kalau ada data yang belum disebut pelanggan, tanyakan dulu.`;
}

function buildFallbackReply(services: Service[], message: string): AiTurn {
  const lower = message.toLowerCase();
  const list = services
    .slice(0, 5)
    .map((s) => `• ${s.name}: ${formatRupiah(s.price_per_unit)}/${s.unit} (${s.duration_hours} jam)`)
    .join("\n");

  if (/(harga|tarif|biaya|berapa|price)/.test(lower)) {
    return {
      reply: `Halo Kak! Berikut layanan NeatWash yang sedang aktif:\n${list}\n\nMau saya bantu hitung estimasi atau langsung jadwalkan penjemputan?`,
      order: null,
    };
  }
  if (/(jam|buka|tutup|operasional)/.test(lower)) {
    return {
      reply: `NeatWash buka ${siteConfig.hours}. Penjemputan tersedia setiap hari, dan resepsionis kami siap 24 jam. Ada yang ingin ditanyakan soal layanan?`,
      order: null,
    };
  }
  if (/(website|web|situs|link|cek status|lacak|tracking)/.test(lower)) {
    return {
      reply: `Kakak bisa cek status pesanan di ${publicSiteUrl()}/#tracking dengan memasukkan kode pesanan (contoh: LND-202612-001). Ada lagi yang bisa saya bantu?`,
      order: null,
    };
  }
  if (/(cod|qris|bayar|pembayaran)/.test(lower)) {
    return {
      reply: "Kami menerima pembayaran COD (tunai saat jemput/antar) dan QRIS dinamis yang akan dikirim ke WhatsApp Kakak. Mau pakai metode yang mana?",
      order: null,
    };
  }
  return {
    reply:
      "Halo Kak, terima kasih sudah menghubungi NeatWash! Saat ini asisten AI sedang dalam mode terbatas. Silakan sebutkan layanan yang diinginkan beserta perkiraan berat/jumlah, alamat penjemputan, dan jadwal jemputnya, nanti admin kami bantu proses ya.",
    order: null,
  };
}

/** Supplies the new inbound message with phone context for the model. */
export async function generateCsTurn(params: GenerateTurnParams): Promise<AiTurn> {
  const env = getEnv();
  if (!isGeminiConfigured(env)) {
    return buildFallbackReply(params.services, params.message);
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY as string });
  const systemInstruction = `${buildSystemPrompt(params.services)}\n\nKonteks pelanggan: nomor WhatsApp ${params.phoneNumber}${params.customerName ? `, nama profil ${params.customerName}` : ""}.`;

  const contents = [
    ...params.history.slice(-16).map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    { role: "user", parts: [{ text: params.message }] },
  ];

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents,
      config: {
        systemInstruction,
        temperature: 0.35,
        responseMimeType: "application/json",
        responseJsonSchema: aiTurnJsonSchema,
      },
    });

    const raw = response.text?.trim() ?? "";
    const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const parsed = aiTurnSchema.safeParse(JSON.parse(cleaned));
    if (parsed.success) return parsed.data;
    console.error("[gemini] structured output failed validation", parsed.error.issues);
  } catch (error) {
    console.error("[gemini] generateContent failed", error instanceof Error ? error.message : "unknown");
  }

  return buildFallbackReply(params.services, params.message);
}

export function buildOrderCreatedMessage(input: {
  orderCode: string;
  customerName: string;
  serviceName: string;
  estimatedQty: number;
  unit: string;
  totalAmount: number;
  pickupSchedule: string;
  paymentMethod: "COD" | "QRIS";
}): string {
  const schedule =
    input.pickupSchedule.length > 24 || Number.isNaN(new Date(input.pickupSchedule).getTime())
      ? input.pickupSchedule
      : formatShortDateTimeId(input.pickupSchedule);

  return [
    `Terima kasih, Kak ${input.customerName}! Pesanan NeatWash sudah kami catat. ✅`,
    "",
    `Kode pesanan: *${input.orderCode}*`,
    `Layanan: ${input.serviceName} · ${input.estimatedQty} ${input.unit}`,
    `Estimasi biaya: ${formatRupiah(input.totalAmount)}`,
    `Jadwal jemput: ${schedule}`,
    `Pembayaran: ${input.paymentMethod === "COD" ? "COD (tunai)" : "QRIS"}`,
    "",
    `Simpan kode pesanan ini untuk cek status di ${publicSiteUrl()}/#tracking. Kurir kami akan menghubungi Kakak sebelum penjemputan. Jika berat aktual berbeda, tagihan akhir akan disesuaikan saat penimbangan.`,
  ].join("\n");
}
