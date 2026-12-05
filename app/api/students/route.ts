import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";
import bcrypt from "bcryptjs";

export async function GET() {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const students = await prisma.user.findMany({
    where: { role: "ALUMNO" },
    include: {
      courses: true, // Incluye los cursos asignados a cada alumno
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

    if (!name || !email || !password) {
      return NextResponse.json({ error: "Nombre, email y contraseña son obligatorios" }, { status: 400 });
    }
    
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: "El email ya está registrado" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const student = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "ALUMNO",
        phone: phone || null,
        isPresential: isPresential || false,
        courses: {
          connect: Array.isArray(courseIds) ? courseIds.map((id: string) => ({ id })) : []
        }
      },
      include: {
        courses: true
      }
    });

    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Error al crear el alumno" }, { status: 500 });
  }
}
