"use client";

import { useSession } from "next-auth/react";

export default function ProfesorInicio() {
  const { data: session } = useSession();

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <h1 className="font-black text-[32px] md:text-[48px] text-secondary-full tracking-tight">
        Bienvenido, {session?.user?.name || "Profesor"}
      </h1>
      <p className="text-lg text-neutral-600">
        Este es tu panel de control. Utiliza la barra lateral para navegar a tus Cursos y Alumnos.
      </p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
        <div className="bg-white p-6 rounded-xl border border-secondary-200/40 shadow-sm flex flex-col gap-2">
          <h2 className="text-xl font-bold text-secondary-full">Gestión de Cursos</h2>
          <p className="text-neutral-500">Crea nuevos cursos, edita su contenido y prepáralos para tus estudiantes.</p>
        </div>
        <div className="bg-white p-6 rounded-xl border border-secondary-200/40 shadow-sm flex flex-col gap-2">
          <h2 className="text-xl font-bold text-secondary-full">Asignación de Alumnos</h2>
          <p className="text-neutral-500">Revisa la lista de estudiantes registrados y asígnales acceso a tus cursos.</p>
        </div>
      </div>
    </div>
  );
}
