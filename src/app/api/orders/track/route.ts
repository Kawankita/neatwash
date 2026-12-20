import { NextResponse } from "next/server";
import { trackOrder } from "@/lib/db/repository";
import { trackOrderQuerySchema } from "@/lib/schemas";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // The tracking widget polls every 5s (~12 requests/minute per open tab), so
  // allow up to 60/min per IP while still blocking abusive bursts.
  const limited = rateLimit(clientKey(request, "track"), 60, 60_000);
  if (!limited.allowed) {
    return tooManyRequests(limited.retryAfterSeconds, "Terlalu banyak percobaan. Coba lagi sebentar lagi.");
  }

  const url = new URL(request.url);
  const parsed = trackOrderQuerySchema.safeParse({ code: url.searchParams.get("code") ?? "" });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Kode pesanan tidak valid" },
      { status: 400 },
    );
  }

  try {
    const result = await trackOrder(parsed.data.code);
    if (!result) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan. Periksa kembali kode pesananmu." },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { data: result },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Gagal mengecek status pesanan. Coba lagi nanti." }, { status: 500 });
  }
}
