import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import type { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { FREQUENCIES, parseMoney, type Frequency } from "@/lib/payments";

export { parseMoney };

/** Devuelve una respuesta 401 si el usuario no es PROFESOR o ADMIN; null si puede continuar. */
export async function requireStaff() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session || (role !== "PROFESOR" && role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return null;
}

export type FeeInput = { courseId: string; amount: string; currency: string; frequency: Frequency };

/**
 * Valida las cuotas que llegan desde "Gestionar alumno".
 * Las filas sin monto se ignoran (curso sin cuota). Devuelve error si alguna es inválida.
 */
export function parseFees(raw: unknown): { fees: FeeInput[] } | { error: string } {
  if (raw === undefined) return { fees: [] };
  if (!Array.isArray(raw)) return { error: "Formato de cuotas inválido" };
  const fees: FeeInput[] = [];
  for (const f of raw) {
    if (!f?.courseId || f.amount === undefined || f.amount === null || String(f.amount).trim() === "") continue;
    const m = parseMoney(f.amount, f.currency);
    if ("error" in m) return { error: m.error };
    fees.push({
      courseId: f.courseId,
      amount: m.amount,
      currency: m.currency,
      frequency: FREQUENCIES.includes(f.frequency) ? f.frequency : "MENSUAL",
    });
  }
  return { fees };
}

/** Deja las cuotas del alumno exactamente como las indicadas (las demás se quitan). */
// Se usa como escritura anidada dentro de user.update: una sola llamada, atómica,
// sin transacción interactiva (que con el pooler de Supabase supera el límite de 5 s).
export function feesNestedUpdate(studentId: string, fees: FeeInput[]): Prisma.StudentFeeUpdateManyWithoutStudentNestedInput {
  return {
    deleteMany: { courseId: { notIn: fees.map((f) => f.courseId) } },
    upsert: fees.map((f) => ({
      where: { studentId_courseId: { studentId, courseId: f.courseId } },
      create: { courseId: f.courseId, amount: f.amount, currency: f.currency, frequency: f.frequency },
      update: { amount: f.amount, currency: f.currency, frequency: f.frequency },
    })),
  };
}
