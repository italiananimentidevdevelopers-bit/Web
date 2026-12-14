"use client";

import { useState, useEffect } from "react";
import { CURRENCIES, FREQ_LABEL, FREQUENCIES, type Frequency } from "@/lib/payments";

type FeeDraft = { amount: string; currency: string; frequency: Frequency };

interface StudentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  student?: any; // null if creating, object if editing
  courses: any[];
}

export default function StudentDrawer({ isOpen, onClose, onSuccess, student, courses }: StudentDrawerProps) {
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newIsPresential, setNewIsPresential] = useState(false);
  const [newCourseIds, setNewCourseIds] = useState<string[]>([]);
  // Cuota por curso (monto, moneda, frecuencia)
  const [fees, setFees] = useState<Record<string, FeeDraft>>({});

  useEffect(() => {
    if (isOpen) {
      if (student) {
        setNewName(student.name || "");
        setNewEmail(student.email || "");
        setNewPassword(""); 
        setNewPhone(student.phone || "");
        setNewIsPresential(student.isPresential || false);
        setNewCourseIds(student.courses?.map((c: any) => c.id) || []);
        setFees(
          Object.fromEntries(
            (student.fees || []).map((f: any) => [
              f.courseId,
              { amount: String(Number(f.amount)), currency: f.currency, frequency: f.frequency },
            ])
          )
        );
      } else {
        setNewName("");
        setNewEmail("");
        setNewPassword("");
        setNewPhone("");
        setNewIsPresential(false);
        setNewCourseIds([]);
        setFees({});
      }
    }
  }, [isOpen, student]);

  // Moneda por defecto para una cuota nueva: la que ya use el alumno en otro curso
  const defaultCurrency = Object.values(fees).find((f) => f.currency)?.currency || "EUR";
  const feeOf = (courseId: string): FeeDraft =>
    fees[courseId] ?? { amount: "", currency: defaultCurrency, frequency: "MENSUAL" };
  const updateFee = (courseId: string, patch: Partial<FeeDraft>) =>
    setFees((prev) => ({ ...prev, [courseId]: { ...feeOf(courseId), ...patch } }));

  const toggleNewCourseSelection = (courseId: string) => {
    setNewCourseIds(prev =>
      prev.includes(courseId) ? prev.filter(id => id !== courseId) : [...prev, courseId]
    );
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = student ? `/api/students/${student.id}` : "/api/students";
      const method = student ? "PUT" : "POST";
      const bodyPayload: any = { 
        name: newName, 
        phone: newPhone,
        isPresential: newIsPresential,
        courseIds: newCourseIds,
        fees: newCourseIds.map((courseId) => ({ courseId, ...feeOf(courseId) })),
      };

      if (!student) {
        bodyPayload.email = newEmail;
        bodyPayload.password = newPassword;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload)
      });
      
      if (res.ok) {
        onSuccess();
        onClose();
      } else {
        const error = await res.json();
        alert(error.error || "Error al guardar el alumno");
      }
    } catch (e) {
      console.error("Error saving student", e);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Overlay */}
      <div 
        className="absolute inset-0 bg-secondary-full/40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Content - rounded left corners */}
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in rounded-l-2xl overflow-hidden" style={{ animation: "slideInRight 0.3s ease-out forwards" }}>
        <div className="flex justify-between items-center p-6 border-b border-secondary-200">
          <h2 className="text-2xl font-bold text-secondary-full">{student ? 'Editar Alumno' : 'Crear Nuevo Alumno'}</h2>
          <button onClick={onClose} className="text-secondary-400 hover:text-secondary-full">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <form id="student-form" onSubmit={handleSaveStudent} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-bold text-secondary-full">Nombre completo</label>
              <input type="text" placeholder="Ej: Juan Pérez" value={newName} onChange={(e) => setNewName(e.target.value)} required className="border border-secondary-300 rounded-lg p-3 outline-none focus:border-secondary-full transition" />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-sm font-bold text-secondary-full">Correo electrónico</label>
              <input type="email" placeholder="juan@ejemplo.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required={!student} disabled={!!student} className="border border-secondary-300 rounded-lg p-3 outline-none focus:border-secondary-full transition disabled:opacity-50 disabled:bg-neutral-100" />
            </div>

            {!student ? (
              <div className="flex flex-col gap-1">
                <label className="text-sm font-bold text-secondary-full">Contraseña provisoria</label>
                <input type="password" placeholder="Min. 6 caracteres" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required className="border border-secondary-300 rounded-lg p-3 outline-none focus:border-secondary-full transition" />
              </div>
            ) : (
              <div className="flex flex-col gap-1 items-start">
                <label className="text-sm font-bold text-secondary-full">Contraseña provisoria</label>
                <button
                  type="button"
                  onClick={async () => {
                    const tempPass = prompt("Ingresa la nueva contraseña temporal para este alumno:");
                    if (tempPass && tempPass.length >= 6) {
                      try {
                        const res = await fetch(`/api/students/${student.id}`, {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ password: tempPass })
                        });
                        if (res.ok) alert("Contraseña actualizada con éxito.");
                        else alert("Error al actualizar contraseña.");
                      } catch (e) {
                        alert("Error de conexión al actualizar contraseña.");
                      }
                    } else if (tempPass !== null) {
                      alert("La contraseña debe tener al menos 6 caracteres.");
                    }
                  }}
                  className="bg-neutral-200 text-neutral-700 px-4 py-2 rounded-lg font-medium hover:bg-neutral-300 transition text-sm"
                >
                  Reiniciar Contraseña
                </button>
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-sm font-bold text-secondary-full">Teléfono de contacto <span className="text-neutral-400 font-normal">(Opcional)</span></label>
              <input type="text" placeholder="+34 123 456 789" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className="border border-secondary-300 rounded-lg p-3 outline-none focus:border-secondary-full transition" />
            </div>

            <div className="flex items-center justify-between p-4 border border-secondary-200 rounded-lg bg-secondary-50">
              <div className="flex flex-col">
                <span className="text-sm font-bold text-secondary-full">Modalidad Presencial</span>
                <span className="text-xs text-neutral-500">¿El alumno asistirá en persona?</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={newIsPresential} onChange={(e) => setNewIsPresential(e.target.checked)} />
                <div className="w-11 h-6 bg-secondary-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-full"></div>
              </label>
            </div>

            <div className="flex flex-col gap-2 mt-2">
              <div>
                <label className="text-sm font-bold text-secondary-full">Cursos y cuota</label>
                <p className="text-xs text-neutral-500">Marca los cursos del alumno y, si quieres, el valor de su cuota. Se usará al registrar pagos.</p>
              </div>
              <div className="flex flex-col gap-1 max-h-[360px] overflow-y-auto border border-secondary-200 rounded-lg p-2 bg-white">
                {courses.length === 0 ? (
                  <p className="text-sm text-neutral-400 italic p-2">No hay cursos creados.</p>
                ) : (
                  courses.map(course => {
                    const checked = newCourseIds.includes(course.id);
                    const fee = feeOf(course.id);
                    return (
                      <div key={course.id} className={`rounded-lg transition ${checked ? "bg-secondary-50 border border-secondary-200/70" : "border border-transparent"}`}>
                        <label className="flex items-center gap-3 p-2 hover:bg-secondary-50 rounded-lg cursor-pointer transition">
                          <input type="checkbox" checked={checked} onChange={() => toggleNewCourseSelection(course.id)} className="size-4 text-primary-full rounded focus:ring-primary-full" />
                          <span className="text-sm font-medium text-secondary-full truncate">{course.title}</span>
                        </label>
                        {checked && (
                          <div className="grid grid-cols-[1fr_72px_110px] gap-2 px-2 pb-2 pl-9">
                            <input
                              inputMode="decimal"
                              placeholder="Cuota (opcional)"
                              aria-label={`Cuota de ${course.title}`}
                              value={fee.amount}
                              onChange={(e) => updateFee(course.id, { amount: e.target.value })}
                              className="border border-secondary-300 rounded-md px-2 py-1.5 text-sm outline-none focus:border-secondary-full transition bg-white min-w-0"
                            />
                            <input
                              list="drawer-currency-codes"
                              aria-label="Moneda"
                              maxLength={3}
                              value={fee.currency}
                              onChange={(e) => updateFee(course.id, { currency: e.target.value.toUpperCase().replace(/[^A-Z]/g, "") })}
                              required={!!fee.amount.trim()}
                              className="border border-secondary-300 rounded-md px-2 py-1.5 text-sm font-semibold uppercase outline-none focus:border-secondary-full transition bg-white min-w-0"
                            />
                            <select
                              aria-label="Frecuencia"
                              value={fee.frequency}
                              onChange={(e) => updateFee(course.id, { frequency: e.target.value as Frequency })}
                              className="border border-secondary-300 rounded-md px-1.5 py-1.5 text-sm outline-none focus:border-secondary-full transition bg-white min-w-0"
                            >
                              {FREQUENCIES.map((f) => <option key={f} value={f}>{FREQ_LABEL[f]}</option>)}
                            </select>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              <datalist id="drawer-currency-codes">{CURRENCIES.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
          </form>
        </div>

        <div className="p-6 border-t border-secondary-200 bg-neutral-50 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="text-secondary-500 font-medium hover:text-secondary-full px-4 py-2">
            Cancelar
          </button>
          <button type="submit" form="student-form" className="bg-primary-full text-white px-6 py-2 rounded-lg font-semibold shadow-sm hover:opacity-90 transition">
            {student ? 'Guardar Cambios' : 'Guardar Alumno'}
          </button>
        </div>
      </div>
      <style dangerouslySetInnerHTML={{
        __html: `
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}} />
    </div>
  );
}
