"use client";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPA_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPA_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false } }
);

/**
 * Sube un archivo directo a Supabase Storage usando una URL firmada que
 * emite /api/upload (evita el límite de tamaño de body de Vercel).
 * Devuelve la URL pública del archivo.
 */
export async function uploadFile(file: File, folder = "misc"): Promise<string> {
  const res = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, folder }),
  });
  if (!res.ok) throw new Error("No se pudo obtener la URL de subida");
  const { bucket, path, token, publicUrl } = await res.json();

  const { error } = await supabase.storage
    .from(bucket)
    .uploadToSignedUrl(path, token, file, { contentType: file.type || undefined });
  if (error) throw error;

  return publicUrl;
}
