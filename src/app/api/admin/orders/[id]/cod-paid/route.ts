import { NextResponse } from "next/server";
import { getApiAdmin } from "@/lib/auth";
import { markCodPaid } from "@/lib/db/repository";
import { AppError, errorMessage } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "ID pesanan tidak valid" }, { status: 400 });
  }
  try {
    const order = await markCodPaid(id, { id: admin.id, name: admin.name });
    return NextResponse.json({ data: order });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
