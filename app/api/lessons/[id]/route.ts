import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const lessonsDir = path.join(process.cwd(), "content", "lessons");
    const filePath = path.join(lessonsDir, `${id}.md`);

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "Lección no encontrada" }, { status: 404 });
    }

    const fileContent = fs.readFileSync(filePath, "utf8");

    const parts = fileContent.split("---");
    if (parts.length < 3) {
      return NextResponse.json({ error: "Formato de lección inválido" }, { status: 400 });
    }

    const frontmatterRaw = parts[1];
    const bodyRaw = parts.slice(2).join("---").trim();

    const meta: Record<string, string> = {};
    const lines = frontmatterRaw.split("\n");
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

    return NextResponse.json({
      meta: {
        id: meta.id || id,
        title: meta.title || "",
        module: meta.module || "Otros",
        order: Number(meta.order) || 99,
        sectionTitle: meta.sectionTitle || "",
        subheading: meta.subheading || "",
        quote: meta.quote || "",
        pdf: meta.pdf || "",
      },
      body: bodyRaw,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
