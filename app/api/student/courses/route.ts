import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../auth/[...nextauth]/route";

export async function GET() {
  const session = await getServerSession(authOptions);
  
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const userEmail = session.user?.email;

  if (!userEmail) {
    return NextResponse.json({ error: "Usuario sin email" }, { status: 400 });
  }

  try {
    // Find the user and their assigned courses, with nested lessons and sections
    const user = await prisma.user.findUnique({
      where: { email: userEmail },
      include: {
        courses: {
          orderBy: { createdAt: "desc" },
          include: {
            lessons: {
              orderBy: { order: "asc" },
              include: {
                sections: {
                  orderBy: { order: "asc" }
                }
              }
            }
          }
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    return NextResponse.json(user.courses);
  } catch (error) {
    return NextResponse.json({ error: "Error al obtener los cursos" }, { status: 500 });
  }
}
