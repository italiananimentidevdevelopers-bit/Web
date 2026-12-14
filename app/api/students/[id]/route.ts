import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { parseFees, feesNestedUpdate } from "@/lib/staff";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const { name, phone, isPresential, courseIds, password } = body;

    // Cuotas: solo se tocan si llegan en la petición
    const parsedFees = body.fees !== undefined ? parseFees(body.fees) : null;
    if (parsedFees && "error" in parsedFees) {
      return NextResponse.json({ error: parsedFees.error }, { status: 400 });
    }

    const dataToUpdate: any = {};
    if (name !== undefined) dataToUpdate.name = name;
    if (phone !== undefined) dataToUpdate.phone = phone || null;
    if (isPresential !== undefined) dataToUpdate.isPresential = isPresential;
    
    if (password) {
      dataToUpdate.password = await bcrypt.hash(password, 10);
    }

    if (courseIds && Array.isArray(courseIds)) {
      dataToUpdate.courses = {
        set: courseIds.map((courseId: string) => ({ id: courseId }))
      };
    }

    if (parsedFees) {
      // Una cuota solo tiene sentido para un curso asignado
      const assigned: string[] = Array.isArray(courseIds)
        ? courseIds
        : (await prisma.user.findUnique({ where: { id }, select: { courses: { select: { id: true } } } }))?.courses.map((c) => c.id) ?? [];
      dataToUpdate.fees = feesNestedUpdate(id, parsedFees.fees.filter((f) => assigned.includes(f.courseId)));
    }

    // Alumno, cursos y cuotas en una sola escritura (atómica)
    const updatedUser = await prisma.user.update({
      where: { id },
      data: dataToUpdate,
      include: { courses: true, fees: true },
    });

    return NextResponse.json(updatedUser, { status: 200 });
  } catch (error) {
    console.error("Error al actualizar alumno:", error);
    return NextResponse.json({ error: "Error al actualizar el alumno" }, { status: 500 });
  }
}
