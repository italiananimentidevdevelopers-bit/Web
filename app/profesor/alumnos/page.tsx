"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import StudentDrawer from "@/components/StudentDrawer";

const VIEW_KEY = "italianaimenti:alumnosView";

const viewListeners = new Set<() => void>();
const subscribeView = (listener: () => void) => {
  viewListeners.add(listener);
  return () => viewListeners.delete(listener);
};

const initialOf = (student: any) =>
  student.name?.[0]?.toUpperCase() || student.email?.[0]?.toUpperCase() || "A";

export default function ProfesorAlumnos() {
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // States for Drawer (Create & Edit)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [studentsRes, coursesRes] = await Promise.all([
        fetch("/api/students"),
        fetch("/api/courses")
      ]);
      if (studentsRes.ok) setStudents(await studentsRes.json());
      if (coursesRes.ok) setCourses(await coursesRes.json());
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  // Vista: tarjetas o lista (se recuerda entre visitas en localStorage)
  const view = useSyncExternalStore(
    subscribeView,
    () => (window.localStorage.getItem(VIEW_KEY) === "list" ? "list" : "cards"),
    () => "cards" as const
  );

  useEffect(() => {
    fetchData();
  }, []);

  const changeView = (v: "cards" | "list") => {
    window.localStorage.setItem(VIEW_KEY, v);
    viewListeners.forEach((l) => l());
  };

  // Handlers for Drawer
  const openDrawerForCreate = () => {
    setEditingStudent(null);
    setIsDrawerOpen(true);
  };

  const openDrawerForEdit = (student: any) => {
    setEditingStudent(student);
    setIsDrawerOpen(true);
  };

  return (
    <div className="flex flex-col gap-6 animate-fade-in w-full relative">
      <div className="flex justify-between items-center border-b border-secondary-200/40 pb-4">
        <h1 className="font-black text-[32px] text-secondary-full tracking-tight">Alumnos</h1>
        <div className="flex items-center gap-3">
          {/* Switch Tarjetas / Lista */}
          <div role="radiogroup" aria-label="Tipo de vista" className="flex items-center bg-secondary-200/40 p-1 rounded-lg">
            {([
              { id: "cards", label: "Tarjetas", icon: "M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" },
              { id: "list", label: "Lista", icon: "M4 6h16M4 12h16M4 18h16" },
            ] as const).map((opt) => {
              const active = view === opt.id;
              return (
                <button
                  key={opt.id}
                  role="radio"
                  aria-checked={active}
                  onClick={() => changeView(opt.id)}
                  title={`Vista de ${opt.label.toLowerCase()}`}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-semibold transition cursor-pointer ${
                    active ? "bg-white text-secondary-full shadow-sm" : "text-secondary-400 hover:text-secondary-full"
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={opt.icon} /></svg>
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>
          <button
            onClick={openDrawerForCreate}
            className="bg-primary-full text-white px-4 py-2 rounded-lg font-semibold shadow-sm hover:opacity-90 transition"
          >
            + Nuevo Alumno
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10 text-neutral-500">Cargando alumnos...</div>
      ) : students.length === 0 ? (
        <div className="text-center py-10 bg-white rounded-xl border border-dashed border-secondary-300 text-neutral-500">
          No hay alumnos registrados en la plataforma.
        </div>
      ) : view === "list" ? (
        <div className="bg-white rounded-xl border border-secondary-200 shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-secondary-200 text-left text-[11px] uppercase tracking-wider text-secondary-400">
                <th className="font-bold px-4 py-3">Alumno</th>
                <th className="font-bold px-4 py-3">Modalidad</th>
                <th className="font-bold px-4 py-3 hidden md:table-cell">Teléfono</th>
                <th className="font-bold px-4 py-3 hidden lg:table-cell">Cursos asignados</th>
                <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr
                  key={student.id}
                  onClick={() => openDrawerForEdit(student)}
                  className="border-b border-secondary-100 last:border-0 hover:bg-secondary-100/60 cursor-pointer transition"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <div className="size-8 bg-secondary-200 rounded-full flex items-center justify-center font-bold text-secondary-full text-sm shrink-0">
                        {initialOf(student)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-secondary-full truncate">{student.name || "Sin nombre"}</p>
                        <p className="text-xs text-neutral-500 truncate">{student.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-[11px] font-bold px-2 py-1 rounded-md ${
                        student.isPresential ? "bg-primary-full/10 text-primary-full" : "bg-secondary-200/50 text-secondary-400"
                      }`}
                    >
                      {student.isPresential ? "Presencial" : "Online"}
                    </span>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-secondary-full whitespace-nowrap">
                    {student.phone || <span className="text-neutral-400">—</span>}
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell">
                    <div className="flex flex-wrap gap-1.5 max-w-[360px]">
                      {student.courses?.map((c: any) => (
                        <span key={c.id} className="bg-primary-full/10 text-primary-full text-[10px] font-bold px-2 py-1 rounded-md truncate max-w-[140px]">
                          {c.title}
                        </span>
                      ))}
                      {(!student.courses || student.courses.length === 0) && (
                        <span className="text-xs text-neutral-400 italic">Ningún curso</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={(e) => { e.stopPropagation(); openDrawerForEdit(student); }}
                      className="text-xs font-semibold text-primary-full hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Gestionar →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {students.map((student) => (
            <div key={student.id} className="bg-white p-5 rounded-xl border border-secondary-200 shadow-sm flex flex-col gap-3 relative overflow-hidden">
              <div className="flex items-center gap-3 border-b border-secondary-100 pb-3">
                <div className="size-10 bg-secondary-200 rounded-full flex items-center justify-center font-bold text-secondary-full text-lg shrink-0">
                  {initialOf(student)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-secondary-full truncate">{student.name || 'Sin nombre'}</p>
                  <p className="text-xs text-neutral-500 truncate">{student.email}</p>
                </div>
              </div>

              {/* Additional Info */}
              <div className="flex justify-between items-center bg-secondary-50 p-2 rounded-lg border border-secondary-100">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase text-secondary-400 font-bold tracking-wider">Modalidad</span>
                  <span className={`text-xs font-bold ${student.isPresential ? 'text-primary-full' : 'text-secondary-400'}`}>
                    {student.isPresential ? 'Presencial' : 'Online'}
                  </span>
                </div>
                {student.phone && (
                  <div className="flex flex-col text-right">
                    <span className="text-[10px] uppercase text-secondary-400 font-bold tracking-wider">Teléfono</span>
                    <span className="text-xs font-bold text-secondary-full">{student.phone}</span>
                  </div>
                )}
              </div>

              <div className="flex-1 mt-2">
                <p className="text-xs font-bold text-secondary-300 uppercase tracking-wider mb-2">Cursos Asignados ({student.courses?.length || 0})</p>
                <div className="flex flex-wrap gap-2">
                  {student.courses?.map((c: any) => (
                    <span key={c.id} className="bg-primary-full/10 text-primary-full text-[10px] font-bold px-2 py-1 rounded-md truncate max-w-[120px]">
                      {c.title}
                    </span>
                  ))}
                  {(!student.courses || student.courses.length === 0) && (
                    <span className="text-xs text-neutral-400 italic">Ningún curso asignado</span>
                  )}
                </div>
              </div>

              <button
                onClick={() => openDrawerForEdit(student)}
                className="w-full bg-secondary-100 text-secondary-full font-semibold py-2 rounded-lg text-sm hover:bg-secondary-200 transition mt-2"
              >
                Gestionar Alumno
              </button>
            </div>
          ))}
        </div>
      )}

      <StudentDrawer 
        isOpen={isDrawerOpen} 
        onClose={() => setIsDrawerOpen(false)} 
        onSuccess={fetchData} 
        student={editingStudent} 
        courses={courses} 
      />
    </div>
  );
}
