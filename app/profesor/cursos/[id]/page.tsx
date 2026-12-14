"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import NotionEditor from "@/components/editor/NotionEditor";
import AutoTextarea from "@/components/editor/AutoTextarea";
import { uploadFile } from "@/lib/upload";

type Selected = { type: "lesson" | "section"; id: string; data: any };

const PANEL = "bg-neutral-100 rounded-[10px] border border-secondary-200/20 shadow-sm flex flex-col min-h-0";

export default function CourseDetail() {
  const params = useParams();
  const router = useRouter();
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<Selected | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const fetchCourse = async () => {
    try {
      const res = await fetch(`/api/courses/${params.id}`);
      if (res.ok) setCourse(await res.json());
      else router.push("/profesor/cursos");
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCourse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  /* ---------------- selección y edición ---------------- */

  const selectItem = (item: Selected | null) => {
    if (item?.id === selectedItem?.id) return;
    if (dirty && !confirm("Tienes cambios sin guardar. ¿Quieres descartarlos?")) return;
    setSelectedItem(item);
    setAudioFile(null);
    setDirty(false);
    setSavedAt(null);
  };

  const updateData = (patch: Record<string, any>) => {
    setSelectedItem((prev) => (prev ? { ...prev, data: { ...prev.data, ...patch } } : prev));
    setDirty(true);
  };

  const toggleCollapsed = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /* ---------------- CRUD ---------------- */

  const handleCreateLesson = async () => {
    const title = prompt("Título de la nueva lección:");
    if (!title) return;
    try {
      const res = await fetch("/api/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId: course.id, title }),
      });
      if (res.ok) fetchCourse();
      else alert("Error al crear lección");
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateSection = async (lessonId: string) => {
    const title = prompt("Título de la nueva sección:");
    if (!title) return;
    try {
      const res = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId, title }),
      });
      if (res.ok) {
        setCollapsed((prev) => {
          const next = new Set(prev);
          next.delete(lessonId);
          return next;
        });
        fetchCourse();
      } else alert("Error al crear sección");
    } catch (e) {
      console.error(e);
    }
  };

  const handleSave = async () => {
    if (!selectedItem || isSaving) return;
    if (!selectedItem.data.title?.trim()) {
      alert("El título no puede estar vacío.");
      return;
    }

    setIsSaving(true);
    let finalAudioUrl = selectedItem.data.audioUrl;

    try {
      if (audioFile) {
        try {
          finalAudioUrl = await uploadFile(audioFile, "podcasts");
        } catch {
          alert("Error al subir el archivo de audio");
          setIsSaving(false);
          return;
        }
      }

      const payload = { ...selectedItem.data };
      if (selectedItem.type === "lesson") payload.audioUrl = finalAudioUrl;

      const url = selectedItem.type === "lesson" ? `/api/lessons/${selectedItem.id}` : `/api/sections/${selectedItem.id}`;
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        if (selectedItem.type === "lesson") {
          setSelectedItem((prev) => (prev ? { ...prev, data: { ...prev.data, audioUrl: finalAudioUrl } } : prev));
        }
        setAudioFile(null);
        setDirty(false);
        setSavedAt(new Date());
        fetchCourse(); // refresca títulos del panel izquierdo sin tocar el editor
      } else {
        alert(`Error al actualizar la ${selectedItem.type === "lesson" ? "lección" : "sección"}`);
      }
    } catch (e) {
      console.error(e);
    }
    setIsSaving(false);
  };

  const handleDeleteItem = async () => {
    if (!selectedItem) return;
    if (!confirm(`¿Estás seguro de eliminar esta ${selectedItem.type === "lesson" ? "lección" : "sección"}? Esta acción no se puede deshacer.`)) return;
    try {
      const url = selectedItem.type === "lesson" ? `/api/lessons/${selectedItem.id}` : `/api/sections/${selectedItem.id}`;
      const res = await fetch(url, { method: "DELETE" });
      if (res.ok) {
        setSelectedItem(null);
        setDirty(false);
        fetchCourse();
      } else {
        alert("Error al eliminar");
      }
    } catch (e) {
      console.error(e);
    }
  };

  /* ---------------- atajos y avisos ---------------- */

  const saveRef = useRef(handleSave);
  saveRef.current = handleSave;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!dirty && !audioFile) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, audioFile]);

  /* ---------------- render ---------------- */

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[calc(100vh-20px)]">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-full" />
      </div>
    );
  }

  if (!course) return null; // redirigiendo

  const parentLesson =
    selectedItem?.type === "section" ? course.lessons?.find((l: any) => l.id === selectedItem.data.lessonId) : null;
  const pendingChanges = dirty || !!audioFile;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-[10px] w-full lg:h-[calc(100vh-20px)] animate-fade-in">
      {/* ============ Panel izquierdo: estructura del curso ============ */}
      <aside className={`${PANEL} max-h-[60vh] lg:max-h-none`}>
        <div className="p-4 pb-3 border-b border-secondary-200/60 shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <Link
              href="/profesor/cursos"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-400 hover:text-primary-full transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              Mis cursos
            </Link>
            <a
              href={`/estudiante_test?preview=${course.id}`}
              target="_blank"
              rel="noopener noreferrer"
              title={pendingChanges ? "Guarda los cambios para verlos en la vista previa" : "Ver el curso como alumno"}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-full border border-primary-full/30 hover:bg-primary-full/10 px-2 py-1 rounded-md transition"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
              Vista previa
            </a>
          </div>
          <h1 className="font-black text-[22px] leading-tight text-secondary-full tracking-tight line-clamp-2">{course.title}</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            {course.lessons?.length || 0} lecciones · Estructura del curso
          </p>
        </div>

        <div className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Lecciones</h2>
          <button
            onClick={handleCreateLesson}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-full hover:bg-primary-full/10 px-2 py-1 rounded-md transition cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth={2.5} d="M12 5v14M5 12h14" /></svg>
            Nueva lección
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-2 pb-3">
          {course.lessons?.map((lesson: any) => {
            const isOpen = !collapsed.has(lesson.id);
            const isSelected = selectedItem?.id === lesson.id;
            return (
              <div key={lesson.id} className="mb-0.5">
                <div
                  onClick={() => selectItem({ type: "lesson", id: lesson.id, data: { ...lesson } })}
                  className={`group flex items-center gap-1.5 pl-1 pr-2 py-1.5 rounded-md cursor-pointer transition ${
                    isSelected ? "bg-primary-full/10 text-primary-full" : "text-secondary-full hover:bg-secondary-200/40"
                  }`}
                >
                  <button
                    onClick={(e) => { e.stopPropagation(); toggleCollapsed(lesson.id); }}
                    className="size-5 shrink-0 flex items-center justify-center rounded text-secondary-400 hover:bg-secondary-200/70 cursor-pointer"
                    title={isOpen ? "Contraer" : "Expandir"}
                  >
                    <svg className={`w-3 h-3 transition-transform ${isOpen ? "rotate-90" : ""}`} fill="currentColor" viewBox="0 0 20 20"><path d="M7 4l7 6-7 6V4z" /></svg>
                  </button>
                  <span className="text-[10px] font-bold text-secondary-400 bg-secondary-200/50 rounded px-1.5 py-0.5 shrink-0">L{lesson.order}</span>
                  <span className={`text-sm truncate flex-1 ${isSelected ? "font-bold" : "font-semibold"}`}>{lesson.title}</span>
                  {lesson.audioUrl && (
                    <svg className="w-3.5 h-3.5 shrink-0 text-primary-full" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-label="Podcast asignado">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M6.5 9.5L10 6v12l-3.5-3.5H4v-5h2.5z" />
                    </svg>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); handleCreateSection(lesson.id); }}
                    className="size-5 shrink-0 flex items-center justify-center rounded text-secondary-400 opacity-0 group-hover:opacity-100 hover:bg-secondary-200/70 transition cursor-pointer"
                    title="Añadir sección"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth={2.5} d="M12 5v14M5 12h14" /></svg>
                  </button>
                </div>

                {isOpen && (
                  <div className="ml-[18px] pl-2 border-l border-secondary-200/70 flex flex-col">
                    {lesson.sections?.map((section: any) => {
                      const active = selectedItem?.id === section.id;
                      return (
                        <div
                          key={section.id}
                          onClick={() => selectItem({ type: "section", id: section.id, data: { ...section } })}
                          className={`flex items-center gap-2 px-2 py-1 rounded-md text-[13px] cursor-pointer transition ${
                            active ? "bg-primary-full/10 text-primary-full font-semibold" : "text-neutral-500 hover:text-secondary-full hover:bg-secondary-200/40"
                          }`}
                        >
                          <svg className="w-3.5 h-3.5 shrink-0 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                          <span className="truncate flex-1">{section.title}</span>
                        </div>
                      );
                    })}
                    <button
                      onClick={() => handleCreateSection(lesson.id)}
                      className="text-left px-2 py-1 text-[12px] font-medium text-secondary-400/80 hover:text-primary-full transition cursor-pointer"
                    >
                      + Añadir sección
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {(!course.lessons || course.lessons.length === 0) && (
            <div className="text-xs text-center text-neutral-400 italic py-8">No hay lecciones creadas.</div>
          )}
        </nav>
      </aside>

      {/* ============ Panel derecho: editor ============ */}
      <section className={`${PANEL} min-h-[70vh] lg:min-h-0 overflow-hidden`}>
        {!selectedItem ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="size-16 bg-secondary-200/40 rounded-full flex items-center justify-center mb-4 text-secondary-400">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
            </div>
            <h3 className="font-bold text-lg text-secondary-full mb-1">Selecciona una lección o sección</h3>
            <p className="text-sm text-neutral-500 max-w-md">
              Elige un elemento del panel izquierdo para editar su título, subir el podcast o redactar el contenido.
            </p>
          </div>
        ) : (
          <>
            {/* Barra superior */}
            <header className="h-12 shrink-0 flex items-center justify-between gap-3 px-4 border-b border-secondary-200/60">
              <div className="flex items-center gap-1.5 text-sm text-neutral-500 min-w-0">
                {parentLesson && (
                  <>
                    <button
                      onClick={() => selectItem({ type: "lesson", id: parentLesson.id, data: { ...parentLesson } })}
                      className="truncate max-w-[200px] hover:text-secondary-full cursor-pointer"
                    >
                      {parentLesson.title}
                    </button>
                    <span className="text-secondary-200">/</span>
                  </>
                )}
                <span className="truncate font-medium text-secondary-full">{selectedItem.data.title || "Sin título"}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:flex items-center gap-1.5 text-xs text-neutral-400">
                  {pendingChanges ? (
                    <><span className="size-1.5 rounded-full bg-primary-full" />Cambios sin guardar</>
                  ) : savedAt ? (
                    <>Guardado {savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</>
                  ) : null}
                </span>
                <button
                  onClick={handleDeleteItem}
                  title="Eliminar"
                  className="size-8 flex items-center justify-center rounded-md text-neutral-400 hover:text-red-500 hover:bg-red-50 transition cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving || !pendingChanges}
                  title="Guardar (Ctrl+S)"
                  className="bg-primary-full text-white px-4 py-1.5 rounded-md text-sm font-semibold shadow-sm hover:opacity-90 transition disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  {isSaving ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </header>

            {/* Página */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="max-w-[780px] mx-auto px-6 md:px-20 pt-10 md:pt-14">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary-full mb-2">
                  {selectedItem.type === "lesson" ? `Lección ${selectedItem.data.order ?? ""}` : `Sección · ${parentLesson?.title ?? ""}`}
                </p>
                <AutoTextarea
                  value={selectedItem.data.title || ""}
                  onChange={(e) => updateData({ title: e.target.value.replace(/\n/g, " ") })}
                  onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                  placeholder="Sin título"
                  className="text-[38px] leading-[1.2] font-black tracking-tight text-secondary-full placeholder:text-secondary-200 mb-4"
                />

                {selectedItem.type === "lesson" && (
                  <div className="flex flex-col gap-8 pb-16">
                    <AutoTextarea
                      value={selectedItem.data.description || ""}
                      onChange={(e) => updateData({ description: e.target.value })}
                      placeholder="Añade una descripción de la lección…"
                      className="text-[16px] leading-[1.75] text-neutral-1000 placeholder:text-secondary-200"
                    />

                    <div className="rounded-xl border border-secondary-200/70 bg-secondary-100/60 p-5">
                      <div className="flex items-center gap-2 mb-3">
                        <svg className="w-5 h-5 text-primary-full" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M17.95 6.05a8 8 0 010 11.9M6.5 9.5L10 6v12l-3.5-3.5H4v-5h2.5z" /></svg>
                        <h3 className="font-bold text-secondary-full">Podcast de la lección</h3>
                      </div>
                      {selectedItem.data.audioUrl && !audioFile && (
                        <audio controls src={selectedItem.data.audioUrl} className="w-full mb-3" />
                      )}
                      <label className="flex items-center gap-3 rounded-lg border border-dashed border-secondary-200 bg-white px-4 py-3 cursor-pointer hover:border-secondary-400 transition">
                        <span className="text-sm font-semibold text-secondary-full">
                          {audioFile ? audioFile.name : selectedItem.data.audioUrl ? "Reemplazar audio" : "Subir archivo de audio"}
                        </span>
                        <span className="text-xs text-neutral-400 ml-auto">.mp3, .wav</span>
                        <input type="file" accept="audio/*" className="hidden" onChange={(e) => setAudioFile(e.target.files?.[0] || null)} />
                      </label>
                      {audioFile && <p className="text-xs text-neutral-500 mt-2">Se subirá al guardar.</p>}
                    </div>
                  </div>
                )}

                {selectedItem.type === "section" && (
                  <NotionEditor
                    key={selectedItem.id}
                    value={selectedItem.data.content || ""}
                    onChange={(md) => updateData({ content: md })}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
