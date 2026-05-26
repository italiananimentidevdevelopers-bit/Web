import { NextResponse } from "next/server";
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

    // Ordenar de forma ascendente por el campo 'order'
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
