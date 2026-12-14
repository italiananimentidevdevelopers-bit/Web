import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff, parseMoney } from "@/lib/staff";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const { id } = await params;
    const body = await req.json();
    const { studentId, courseId, paidAt, period, method, notes } = body;
    if (!studentId) return NextResponse.json({ error: "Selecciona un alumno" }, { status: 400 });

    const money = parseMoney(body.amount, body.currency);
    if ("error" in money) return NextResponse.json({ error: money.error }, { status: 400 });

    const payment = await prisma.payment.update({
      where: { id },
      data: {
        studentId,
        courseId: courseId || null,
        amount: money.amount,
        currency: money.currency,
        paidAt: paidAt ? new Date(paidAt) : undefined,
        period: period || null,
        method: method || null,
        notes: notes || null,
      },
      include: {
        student: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });
    return NextResponse.json(payment);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Error al actualizar el pago" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const { id } = await params;
    await prisma.payment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Error al eliminar el pago" }, { status: 500 });
  }
}
