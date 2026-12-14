import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff, parseMoney } from "@/lib/staff";
import { FREQUENCIES } from "@/lib/payments";

export async function GET() {
  const denied = await requireStaff();
  if (denied) return denied;

  const fees = await prisma.studentFee.findMany();
  return NextResponse.json(fees);
}

/** Crea o actualiza la tarifa de un alumno en un curso. */
export async function PUT(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = await req.json();
    const { studentId, courseId } = body;
    if (!studentId || !courseId) {
      return NextResponse.json({ error: "Alumno y curso son obligatorios" }, { status: 400 });
    }
    const money = parseMoney(body.amount, body.currency);
    if ("error" in money) return NextResponse.json({ error: money.error }, { status: 400 });
    const frequency = FREQUENCIES.includes(body.frequency) ? body.frequency : "MENSUAL";

    const fee = await prisma.studentFee.upsert({
      where: { studentId_courseId: { studentId, courseId } },
      create: { studentId, courseId, amount: money.amount, currency: money.currency, frequency },
      update: { amount: money.amount, currency: money.currency, frequency },
    });
    return NextResponse.json(fee);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Error al guardar la tarifa" }, { status: 500 });
  }
}

/** Quita la tarifa: /api/fees?studentId=...&courseId=... */
export async function DELETE(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  const { searchParams } = new URL(req.url);
  const studentId = searchParams.get("studentId");
  const courseId = searchParams.get("courseId");
  if (!studentId || !courseId) {
    return NextResponse.json({ error: "Alumno y curso son obligatorios" }, { status: 400 });
  }
  await prisma.studentFee.deleteMany({ where: { studentId, courseId } });
  return NextResponse.json({ ok: true });
}
