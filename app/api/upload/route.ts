import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No se recibió ningún archivo." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    
    // Asegurarse de que el directorio existe
    const uploadDir = path.join(process.cwd(), "public", "uploads", "podcasts");
    try {
      await mkdir(uploadDir, { recursive: true });
    } catch (e) {
      // Ignorar si el directorio ya existe
    }

    // Crear un nombre único para el archivo
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    // Limpiar el nombre original (eliminar espacios y caracteres especiales básicos)
    const originalName = file.name.replace(/[^a-zA-Z0-9.\-]/g, "_");
    const filename = `${uniqueSuffix}-${originalName}`;
    const filePath = path.join(uploadDir, filename);

    // Guardar el archivo
    await writeFile(filePath, buffer);

    // Generar la URL pública
    const publicUrl = `/uploads/podcasts/${filename}`;
    
    return NextResponse.json({ url: publicUrl }, { status: 201 });
  } catch (error) {
    console.error("Error al subir el archivo:", error);
    return NextResponse.json({ error: "Error al subir el archivo." }, { status: 500 });
  }
}
