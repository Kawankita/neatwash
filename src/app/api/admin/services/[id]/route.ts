import { NextResponse } from "next/server";
import { getApiAdmin } from "@/lib/auth";
import { deleteService, updateService } from "@/lib/db/repository";
import { AppError, errorMessage } from "@/lib/errors";
import { serviceUpdateSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "ID layanan tidak valid" }, { status: 400 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = serviceUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data layanan tidak valid" },
      { status: 400 },
    );
  }

  try {
    const service = await updateService(id, parsed.data);
    return NextResponse.json({ data: service });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "ID layanan tidak valid" }, { status: 400 });
  }

  try {
    await deleteService(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
