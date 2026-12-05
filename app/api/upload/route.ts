import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin, STORAGE_BUCKET } from "@/lib/supabase-admin";

const ALLOWED_FOLDERS = new Set(["covers", "podcasts", "images", "misc"]);

// Emite una URL firmada para que el navegador suba el archivo directo a Supabase Storage.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session || (role !== "PROFESOR" && role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { filename, folder } = await req.json();
    if (!filename || typeof filename !== "string") {
      return NextResponse.json({ error: "Falta el nombre del archivo." }, { status: 400 });
    }
    const dir = ALLOWED_FOLDERS.has(folder) ? folder : "misc";

    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const safeName = filename.replace(/[^a-zA-Z0-9.\-]/g, "_");
    const path = `${dir}/${uniqueSuffix}-${safeName}`;

    const { data, error } = await supabaseAdmin.storage
      .from(STORAGE_BUCKET)
      .createSignedUploadUrl(path);
    if (error || !data) throw error;

    const { data: pub } = supabaseAdmin.storage.from(STORAGE_BUCKET).getPublicUrl(path);

    return NextResponse.json(
      { bucket: STORAGE_BUCKET, path: data.path, token: data.token, publicUrl: pub.publicUrl },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al firmar la subida:", error);
    return NextResponse.json({ error: "Error al preparar la subida." }, { status: 500 });
  }
}
