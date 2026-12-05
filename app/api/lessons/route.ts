import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    const lessonsDir = path.join(process.cwd(), "content", "lessons");

    if (!fs.existsSync(lessonsDir)) {
      return NextResponse.json([]);
    }

    const files = fs.readdirSync(lessonsDir);
    const lessons = [];

    for (const file of files) {
      if (file.endsWith(".md")) {
        const filePath = path.join(lessonsDir, file);
        const fileContent = fs.readFileSync(filePath, "utf8");

        const frontmatter = parseFrontmatter(fileContent);
        lessons.push({
          id: frontmatter.id || file.replace(".md", ""),
          slug: frontmatter.slug || file.replace(".md", ""),
          title: frontmatter.title || "",
          module: frontmatter.module || "Otros",
          order: Number(frontmatter.order) || 99,
        });
      }
    }

    lessons.sort((a, b) => a.order - b.order);

    return NextResponse.json(lessons);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

function parseFrontmatter(content: string) {
  const meta: Record<string, string> = {};
  const parts = content.split("---");
  if (parts.length >= 3) {
    const lines = parts[1].split("\n");
    for (const line of lines) {
      const match = line.match(/^([^:]+):\s*(.*)$/);
      if (match) {
        let val = match[2].trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.substring(1, val.length - 1);
        }
        meta[match[1].trim()] = val;
      }
    }
  }
  return meta;
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { courseId, title, description, audioUrl, order } = body;

    if (!courseId || !title) {
      return NextResponse.json({ error: "El ID del curso y el título son obligatorios" }, { status: 400 });
    }

    let nextOrder = order;
    if (nextOrder === undefined) {
      const lastLesson = await prisma.lesson.findFirst({
        where: { courseId },
        orderBy: { order: "desc" }
      });
      nextOrder = lastLesson ? lastLesson.order + 1 : 1;
    }

    const lesson = await prisma.lesson.create({
      data: {
        title,
        description,
        audioUrl,
        order: nextOrder,
        courseId
      },
    });

    return NextResponse.json(lesson, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Error al crear la lección" }, { status: 500 });
  }
}
