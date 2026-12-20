import { NextResponse } from "next/server";
import { getApiAdmin } from "@/lib/auth";
import { createService, getServices } from "@/lib/db/repository";
import { AppError, errorMessage } from "@/lib/errors";
import { serviceInputSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  const services = await getServices();
  return NextResponse.json({ data: services });
}

export async function POST(request: Request) {
  const admin = await getApiAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  const parsed = serviceInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data layanan tidak valid" },
      { status: 400 },
    );
  }

  try {
    const service = await createService(parsed.data);
    return NextResponse.json({ data: service }, { status: 201 });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
