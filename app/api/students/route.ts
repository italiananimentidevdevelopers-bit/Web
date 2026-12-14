import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { parseFees } from "@/lib/staff";

export async function GET() {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const students = await prisma.user.findMany({
    where: { role: "ALUMNO" },
    include: {
      courses: true, // Incluye los cursos asignados a cada alumno
      fees: true, // Cuota acordada por curso
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(students);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, email, password, phone, isPresential, courseIds } = body;

    const parsedFees = parseFees(body.fees);
    if ("error" in parsedFees) {
      return NextResponse.json({ error: parsedFees.error }, { status: 400 });
    }
    const assigned = Array.isArray(courseIds) ? courseIds : [];
    const fees = parsedFees.fees.filter((f) => assigned.includes(f.courseId));

    if (!name || !email || !password) {
      return NextResponse.json({ error: "Nombre, email y contraseña son obligatorios" }, { status: 400 });
    }
    
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: "El email ya está registrado" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Alumno, cursos y cuotas en una sola escritura (atómica)
    const student = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "ALUMNO",
        phone: phone || null,
        isPresential: isPresential || false,
        courses: {
          connect: assigned.map((id: string) => ({ id })),
        },
        fees: { create: fees },
      },
      include: { courses: true, fees: true },
    });

    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Error al crear el alumno" }, { status: 500 });
  }
}
