/**
 * MCP local para cargar contenido del campus (cursos, lecciones, secciones y archivos)
 * directamente en Supabase (Postgres vía Prisma + Storage).
 *
 * Ejecutar: npx tsx --env-file=.env mcp/server.ts   (transporte stdio)
 * IMPORTANTE: nada debe escribir en stdout salvo el protocolo MCP → usar console.error para logs.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";

const STORAGE_BUCKET = "media";
const FOLDERS = ["covers", "podcasts", "images", "misc"] as const;

const prisma = new PrismaClient(); // sin log de queries: ensuciaría stdout
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPA_SUPABASE_URL!,
  process.env.SUPA_SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const MIME: Record<string, string> = {
  ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".ogg": "audio/ogg",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".svg": "image/svg+xml", ".pdf": "application/pdf",
};

const ok = (data: unknown) => ({
  content: [{ type: "text" as const, text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }],
});
const fail = (e: unknown) => ({
  isError: true,
  content: [{ type: "text" as const, text: `Error: ${e instanceof Error ? e.message : String(e)}` }],
});

/** Envuelve un handler para devolver errores como resultado MCP en vez de romper. */
function safe<A>(fn: (args: A) => Promise<unknown>) {
  return async (args: A) => {
    try {
      return ok(await fn(args));
    } catch (e) {
      console.error(e);
      return fail(e);
    }
  };
}

async function nextLessonOrder(courseId: string) {
  const agg = await prisma.lesson.aggregate({ where: { courseId }, _max: { order: true } });
  return (agg._max.order ?? 0) + 1;
}
async function nextSectionOrder(lessonId: string) {
  const agg = await prisma.section.aggregate({ where: { lessonId }, _max: { order: true } });
  return (agg._max.order ?? 0) + 1;
}

/** Quita el frontmatter YAML simple y devuelve { meta, body }. */
function parseMarkdown(raw: string) {
  const meta: Record<string, string> = {};
  let body = raw.replace(/^﻿/, "");
  const m = body.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (m) {
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^([^:]+):\s*(.*)$/);
      if (kv) meta[kv[1].trim()] = kv[2].trim().replace(/^["']|["']$/g, "");
    }
    body = body.slice(m[0].length);
  }
  return { meta, body };
}

/**
 * Divide el cuerpo en secciones por encabezados "## ".
 * Un encabezado sin contenido (p. ej. "## Attività 1" seguido de otro "## ...") se usa
 * como prefijo del título de la siguiente sección: "Attività 1 — Gli studi coloniali".
 */
function splitSections(body: string) {
  const sections: { title: string; content: string }[] = [];
  const skipped: string[] = [];
  let current: { title: string; lines: string[] } | null = null;
  let pendingPrefix: string[] = [];
  const preamble: string[] = [];

  const flush = () => {
    if (!current) return;
    const content = current.lines.join("\n").trim();
    if (content) {
      sections.push({ title: [...pendingPrefix, current.title].join(" — "), content });
      pendingPrefix = [];
    } else {
      pendingPrefix.push(current.title);
    }
  };

  for (const line of body.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+?)\s*#*\s*$/);
    if (h && !line.startsWith("###")) {
      flush();
      current = { title: h[1].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    } else {
      preamble.push(line);
    }
  }
  flush();
  skipped.push(...pendingPrefix); // encabezados vacíos al final del archivo

  const pre = preamble.join("\n").trim();
  if (pre) sections.unshift({ title: "Introduzione", content: pre });
  return { sections, skipped };
}

const server = new McpServer({ name: "controita-content", version: "1.0.0" });

// ───────────── Lectura ─────────────

server.registerTool(
  "list_courses",
  {
    title: "Listar cursos",
    description: "Lista todos los cursos con su id, título y número de lecciones.",
    annotations: { readOnlyHint: true },
  },
  safe(async () => {
    const courses = await prisma.course.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, description: true, coverImage: true, _count: { select: { lessons: true, students: true } } },
    });
    return courses;
  })
);

server.registerTool(
  "get_course",
  {
    title: "Ver curso",
    description:
      "Devuelve un curso con sus lecciones y secciones (ids, títulos, orden). Usa includeContent=true para traer también el markdown de cada sección.",
    inputSchema: { courseId: z.string(), includeContent: z.boolean().optional() },
    annotations: { readOnlyHint: true },
  },
  safe(async ({ courseId, includeContent }) => {
    return prisma.course.findUniqueOrThrow({
      where: { id: courseId },
      include: {
        lessons: {
          orderBy: { order: "asc" },
          include: {
            sections: {
              orderBy: { order: "asc" },
              select: { id: true, title: true, order: true, content: includeContent ?? false },
            },
          },
        },
      },
    });
  })
);

server.registerTool(
  "get_section",
  {
    title: "Ver sección",
    description: "Devuelve una sección con su contenido markdown completo.",
    inputSchema: { sectionId: z.string() },
    annotations: { readOnlyHint: true },
  },
  safe(async ({ sectionId }) => prisma.section.findUniqueOrThrow({ where: { id: sectionId } }))
);

// ───────────── Cursos ─────────────

server.registerTool(
  "create_course",
  {
    title: "Crear curso",
    description: "Crea un curso vacío (sin lecciones). coverImage debe ser una URL (usa upload_file para subir una imagen local).",
    inputSchema: { title: z.string().min(1), description: z.string().optional(), coverImage: z.string().url().optional() },
  },
  safe(async (args) => prisma.course.create({ data: args }))
);

server.registerTool(
  "update_course",
  {
    title: "Editar curso",
    description: "Actualiza título, descripción o portada de un curso.",
    inputSchema: {
      courseId: z.string(),
      title: z.string().min(1).optional(),
      description: z.string().optional(),
      coverImage: z.string().url().optional(),
    },
    annotations: { idempotentHint: true },
  },
  safe(async ({ courseId, ...data }) => prisma.course.update({ where: { id: courseId }, data }))
);

// ───────────── Lecciones ─────────────

server.registerTool(
  "create_lesson",
  {
    title: "Crear lección",
    description: "Crea una lección en un curso. Si no se indica order, se agrega al final. audioUrl: URL del podcast (usa upload_file).",
    inputSchema: {
      courseId: z.string(),
      title: z.string().min(1),
      description: z.string().optional(),
      audioUrl: z.string().url().optional(),
      order: z.number().int().positive().optional(),
    },
  },
  safe(async ({ order, ...data }) =>
    prisma.lesson.create({ data: { ...data, order: order ?? (await nextLessonOrder(data.courseId)) } })
  )
);

server.registerTool(
  "update_lesson",
  {
    title: "Editar lección",
    description: "Actualiza título, descripción, audio u orden de una lección.",
    inputSchema: {
      lessonId: z.string(),
      title: z.string().min(1).optional(),
      description: z.string().optional(),
      audioUrl: z.string().url().optional(),
      order: z.number().int().positive().optional(),
    },
    annotations: { idempotentHint: true },
  },
  safe(async ({ lessonId, ...data }) => prisma.lesson.update({ where: { id: lessonId }, data }))
);

server.registerTool(
  "delete_lesson",
  {
    title: "Borrar lección",
    description: "Borra una lección y TODAS sus secciones. Irreversible.",
    inputSchema: { lessonId: z.string() },
    annotations: { destructiveHint: true },
  },
  safe(async ({ lessonId }) => {
    const l = await prisma.lesson.delete({ where: { id: lessonId } });
    return `Lección "${l.title}" borrada.`;
  })
);

// ───────────── Secciones ─────────────

server.registerTool(
  "create_section",
  {
    title: "Crear sección",
    description: "Crea una sección de contenido (markdown) en una lección. Si no se indica order, se agrega al final.",
    inputSchema: {
      lessonId: z.string(),
      title: z.string().min(1),
      content: z.string(),
      order: z.number().int().positive().optional(),
    },
  },
  safe(async ({ order, ...data }) => {
    const s = await prisma.section.create({
      data: { ...data, order: order ?? (await nextSectionOrder(data.lessonId)) },
    });
    return { id: s.id, title: s.title, order: s.order, chars: s.content.length };
  })
);

server.registerTool(
  "update_section",
  {
    title: "Editar sección",
    description: "Actualiza título, contenido markdown u orden de una sección.",
    inputSchema: {
      sectionId: z.string(),
      title: z.string().min(1).optional(),
      content: z.string().optional(),
      order: z.number().int().positive().optional(),
    },
    annotations: { idempotentHint: true },
  },
  safe(async ({ sectionId, ...data }) => {
    const s = await prisma.section.update({ where: { id: sectionId }, data });
    return { id: s.id, title: s.title, order: s.order, chars: s.content.length };
  })
);

server.registerTool(
  "delete_section",
  {
    title: "Borrar sección",
    description: "Borra una sección. Irreversible.",
    inputSchema: { sectionId: z.string() },
    annotations: { destructiveHint: true },
  },
  safe(async ({ sectionId }) => {
    const s = await prisma.section.delete({ where: { id: sectionId } });
    return `Sección "${s.title}" borrada.`;
  })
);

// ───────────── Archivos ─────────────

server.registerTool(
  "upload_file",
  {
    title: "Subir archivo",
    description:
      "Sube un archivo local (audio, imagen, pdf) al bucket público de Supabase Storage y devuelve su URL pública. Máx. 50 MB.",
    inputSchema: {
      filePath: z.string().describe("Ruta absoluta del archivo en esta máquina"),
      folder: z.enum(FOLDERS).default("misc"),
    },
  },
  safe(async ({ filePath, folder }) => {
    const buf = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const safeName = path.basename(filePath).replace(/[^a-zA-Z0-9.\-]/g, "_");
    const objectPath = `${folder}/${Date.now()}-${Math.round(Math.random() * 1e9)}-${safeName}`;
    const { error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(objectPath, buf, { contentType: MIME[ext] ?? "application/octet-stream" });
    if (error) throw error;
    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath);
    return { url: data.publicUrl, bytes: buf.length };
  })
);

// ───────────── Importación de markdown ─────────────

server.registerTool(
  "import_markdown_lesson",
  {
    title: "Importar lección desde markdown",
    description:
      "Lee un archivo .md local y crea una lección en el curso: el título sale del frontmatter (title) o del nombre del archivo, " +
      "y cada encabezado '## ' se convierte en una sección. Un encabezado sin contenido se antepone al título de la siguiente sección. " +
      "Usa dryRun=true para previsualizar sin escribir nada.",
    inputSchema: {
      courseId: z.string(),
      filePath: z.string().describe("Ruta absoluta del .md"),
      title: z.string().optional().describe("Sobrescribe el título de la lección"),
      description: z.string().optional(),
      audioUrl: z.string().url().optional(),
      order: z.number().int().positive().optional(),
      dryRun: z.boolean().default(false),
    },
  },
  safe(async ({ courseId, filePath, title, description, audioUrl, order, dryRun }) => {
    const raw = await readFile(filePath, "utf8");
    const { meta, body } = parseMarkdown(raw);
    const { sections, skipped } = splitSections(body);
    if (!sections.length) throw new Error("El archivo no tiene contenido para crear secciones.");

    const lessonTitle = title ?? meta.title ?? path.basename(filePath, path.extname(filePath));
    const lessonDescription = description ?? meta.subheading ?? meta.sectionTitle;
    const preview = {
      lessonTitle,
      lessonDescription,
      sections: sections.map((s, i) => ({ order: i + 1, title: s.title, chars: s.content.length })),
      skippedEmptyHeadings: skipped,
      frontmatter: meta,
    };
    if (dryRun) return { dryRun: true, ...preview };

    await prisma.course.findUniqueOrThrow({ where: { id: courseId }, select: { id: true } });
    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        title: lessonTitle,
        description: lessonDescription,
        audioUrl,
        order: order ?? (await nextLessonOrder(courseId)),
        sections: { create: sections.map((s, i) => ({ title: s.title, content: s.content, order: i + 1 })) },
      },
    });
    return { lessonId: lesson.id, order: lesson.order, ...preview };
  })
);

async function main() {
  await server.connect(new StdioServerTransport());
  console.error("controita-content MCP listo (stdio)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
