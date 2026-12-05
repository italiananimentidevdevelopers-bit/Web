"use client";

import { useState, useEffect } from "react";
import StudentDrawer from "@/components/StudentDrawer";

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

  useEffect(() => {
    fetchData();
  }, []);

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
        <button
          onClick={openDrawerForCreate}
          className="bg-primary-full text-white px-4 py-2 rounded-lg font-semibold shadow-sm hover:opacity-90 transition"
        >
          + Nuevo Alumno
        </button>
      </div>

      {loading ? (
        <div className="text-center py-10 text-neutral-500">Cargando alumnos...</div>
      ) : students.length === 0 ? (
        <div className="text-center py-10 bg-white rounded-xl border border-dashed border-secondary-300 text-neutral-500">
          No hay alumnos registrados en la plataforma.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {students.map((student) => (
            <div key={student.id} className="bg-white p-5 rounded-xl border border-secondary-200 shadow-sm flex flex-col gap-3 relative overflow-hidden">
              <div className="flex items-center gap-3 border-b border-secondary-100 pb-3">
                <div className="size-10 bg-secondary-200 rounded-full flex items-center justify-center font-bold text-secondary-full text-lg shrink-0">
                  {student.name?.[0]?.toUpperCase() || student.email?.[0]?.toUpperCase() || 'A'}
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
