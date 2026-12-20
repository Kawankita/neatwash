import { NextResponse } from "next/server";
import { getServices } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const services = await getServices({ activeOnly: true });
    return NextResponse.json({ data: services });
  } catch {
    return NextResponse.json({ error: "Gagal memuat layanan" }, { status: 500 });
  }
}
