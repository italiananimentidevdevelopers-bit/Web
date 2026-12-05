import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { lessonId, title, content, order } = body;

    if (!lessonId || !title) {
      return NextResponse.json({ error: "El ID de la lección y el título son obligatorios" }, { status: 400 });
    }

    let nextOrder = order;
    if (nextOrder === undefined) {
      const lastSection = await prisma.section.findFirst({
        where: { lessonId },
        orderBy: { order: "desc" }
      });
      nextOrder = lastSection ? lastSection.order + 1 : 1;
    }

    const section = await prisma.section.create({
      data: {
        title,
        content: content || "",
        order: nextOrder,
        lessonId
      },
    });

    return NextResponse.json(section, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Error al crear la sección" }, { status: 500 });
  }
}
