import { NextResponse } from "next/server";
import { getApiAdmin } from "@/lib/auth";
import { getOrderById, updateOrder } from "@/lib/db/repository";
import { AppError, errorMessage } from "@/lib/errors";
import { updateOrderSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  const { id } = await context.params;
  const order = await getOrderById(id);
  if (!order) return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  return NextResponse.json({ data: order });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = updateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pembaruan tidak valid" },
      { status: 400 },
    );
  }

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "ID pesanan tidak valid" }, { status: 400 });
  }

  try {
    const order = await updateOrder(id, parsed.data, { id: admin.id, name: admin.name });
    return NextResponse.json({ data: order });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
