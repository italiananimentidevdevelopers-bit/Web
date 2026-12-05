"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";

export default function ProfesorCursos() {
  const { data: session } = useSession();
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/courses");
      if (res.ok) {
        const data = await res.json();
        setCourses(data);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    let coverUrl = null;

    try {
      if (coverFile) {
        const formData = new FormData();
        formData.append("file", coverFile);
        
        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          body: formData
        });
        
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          coverUrl = uploadData.url;
        } else {
          alert("Error al subir la portada");
          setIsSaving(false);
          return;
        }
      }

      const res = await fetch("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle, description: newDescription, coverImage: coverUrl })
      });
      if (res.ok) {
        setNewTitle("");
        setNewDescription("");
        setCoverFile(null);
        setIsCreating(false);
        fetchCourses();
      } else {
        alert("Error al crear el curso");
      }
    } catch (e) {
      console.error("Error creating course", e);
    }
    setIsSaving(false);
  };

  return (
    <div className="flex flex-col gap-6 animate-fade-in w-full">
      <div className="flex justify-between items-center border-b border-secondary-200/40 pb-4">
        <h1 className="font-black text-[32px] text-secondary-full tracking-tight">Cursos</h1>
        <button
          onClick={() => setIsCreating(true)}
          className="bg-primary-full text-white px-4 py-2 rounded-lg font-semibold shadow-sm hover:opacity-90 transition"
        >
          + Nuevo Curso
        </button>
      </div>

      {isCreating && (
        <div className="bg-white p-6 rounded-xl border border-secondary-200 shadow-sm flex flex-col gap-4 animate-slide-in">
          <h2 className="text-xl font-bold text-secondary-full">Crear Nuevo Curso</h2>
          <form onSubmit={handleCreateCourse} className="flex flex-col gap-4">
            <input
              type="text"
              placeholder="Título del curso"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              className="border border-secondary-300 rounded-lg p-3 outline-none focus:border-secondary-full transition"
            />
            <textarea
              placeholder="Descripción (opcional)"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className="border border-secondary-300 rounded-lg p-3 outline-none focus:border-secondary-full transition min-h-[100px]"
            />
            <div className="flex flex-col gap-1">
              <label className="text-sm font-bold text-secondary-full">Portada del Curso (Opcional)</label>
              <input 
                type="file"
                accept="image/*"
                onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                className="border border-secondary-300 rounded-lg p-3 outline-none focus:border-secondary-full transition" 
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="text-secondary-400 font-medium hover:text-secondary-full transition px-4 py-2"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="bg-primary-full text-white px-6 py-2 rounded-lg font-semibold shadow-sm hover:opacity-90 transition disabled:opacity-50"
              >
                {isSaving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="text-center py-10 text-neutral-500">Cargando cursos...</div>
      ) : courses.length === 0 ? (
        <div className="text-center py-10 bg-white rounded-xl border border-dashed border-secondary-300 text-neutral-500">
          No hay cursos creados todavía.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((c) => (
            <Link href={`/profesor/cursos/${c.id}`} key={c.id} className="bg-white p-5 rounded-xl border border-secondary-200 shadow-sm flex flex-col gap-2 hover:shadow-md transition hover:border-primary-full group cursor-pointer block">
              <h3 className="text-lg font-bold text-secondary-full group-hover:text-primary-full transition">{c.title}</h3>
              <p className="text-sm text-neutral-500 line-clamp-3 flex-1">
                {c.description || "Sin descripción"}
              </p>
              <div className="mt-4 flex justify-between items-center text-xs font-semibold text-secondary-300">
                <span>ID: {c.id.slice(-6)}</span>
                <span className="text-primary-full group-hover:underline">Gestionar Contenido →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
