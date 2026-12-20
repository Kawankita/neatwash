import { NextResponse } from "next/server";
import { getApiAdmin } from "@/lib/auth";
import { getOrders } from "@/lib/db/repository";
import { orderListQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const url = new URL(request.url);
  const parsed = orderListQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Parameter filter tidak valid" },
      { status: 400 },
    );
  }

  try {
    const result = await getOrders(parsed.data);
    return NextResponse.json({ data: result });
  } catch {
    return NextResponse.json({ error: "Gagal memuat daftar pesanan" }, { status: 500 });
  }
}
