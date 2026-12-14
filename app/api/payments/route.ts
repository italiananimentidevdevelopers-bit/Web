import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff, parseMoney } from "@/lib/staff";

const include = {
  student: { select: { id: true, name: true, email: true } },
  course: { select: { id: true, title: true } },
};

export async function GET() {
  const denied = await requireStaff();
  if (denied) return denied;

  const payments = await prisma.payment.findMany({
    include,
    orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
  });
  return NextResponse.json(payments);
}

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = await req.json();
    const { studentId, courseId, paidAt, period, method, notes } = body;
    if (!studentId) return NextResponse.json({ error: "Selecciona un alumno" }, { status: 400 });

    const money = parseMoney(body.amount, body.currency);
    if ("error" in money) return NextResponse.json({ error: money.error }, { status: 400 });

    const payment = await prisma.payment.create({
      data: {
        studentId,
        courseId: courseId || null,
        amount: money.amount,
        currency: money.currency,
        paidAt: paidAt ? new Date(paidAt) : new Date(),
        period: period || null,
        method: method || null,
        notes: notes || null,
      },
      include,
    });
    return NextResponse.json(payment);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Error al registrar el pago" }, { status: 500 });
  }
}
