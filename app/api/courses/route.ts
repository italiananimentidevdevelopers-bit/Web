import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";

export async function GET() {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const courses = await prisma.course.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(courses);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { title, description, coverImage } = body;

    if (!title) {
      return NextResponse.json({ error: "El título es requerido" }, { status: 400 });
    }

    const course = await prisma.course.create({
      data: {
        title,
        description,
        coverImage,
        lessons: {
          create: [
            {
              title: "Introducción a la primera lección",
              description: "Podcast introductorio de la lección",
              order: 1,
              sections: {
                create: [
                  {
                    title: "Introducción al curso",
                    content: "Bienvenidos a este nuevo curso. Aquí aprenderás...",
                    order: 1
                  }
                ]
              }
            }
          ]
        }
      },
    });

    return NextResponse.json(course, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Error al crear el curso" }, { status: 500 });
  }
}
