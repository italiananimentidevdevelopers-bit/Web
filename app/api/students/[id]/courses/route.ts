import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../auth/[...nextauth]/route";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { id } = await params; // ID del estudiante
    const body = await req.json();
    const { courseIds } = body; // Array de IDs de cursos a asignar

    if (!Array.isArray(courseIds)) {
      return NextResponse.json({ error: "courseIds debe ser un array" }, { status: 400 });
    }

    // Actualizamos al usuario usando 'set' para reemplazar la lista de cursos conectados
    const updatedUser = await prisma.user.update({
      where: { id },
      data: {
        courses: {
          set: courseIds.map(courseId => ({ id: courseId }))
        }
      },
      include: {
        courses: true
      }
    });

    return NextResponse.json(updatedUser, { status: 200 });
  } catch (error) {
    console.error("Error al asignar cursos:", error);
    return NextResponse.json({ error: "Error al asignar cursos" }, { status: 500 });
  }
}
