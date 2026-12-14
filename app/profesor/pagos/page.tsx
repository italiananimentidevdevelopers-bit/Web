"use client";

import { useEffect, useMemo, useState } from "react";
import { CURRENCIES, FREQ_LABEL, FREQUENCIES, money, type Frequency } from "@/lib/payments";

/* ---------------- tipos ---------------- */

type CourseRef = { id: string; title: string };
type Student = { id: string; name: string | null; email: string | null; courses: CourseRef[] };
type Payment = {
  id: string;
  studentId: string;
  courseId: string | null;
  amount: string; // Decimal llega como string
  currency: string;
  paidAt: string;
  period: string | null;
  method: string | null;
  notes: string | null;
  student: { id: string; name: string | null; email: string | null };
  course: CourseRef | null;
};
type Fee = { id: string; studentId: string; courseId: string; amount: string; currency: string; frequency: Frequency };

type PaymentForm = {
  id?: string;
  studentId: string;
  courseId: string;
  amount: string;
  currency: string;
  paidAt: string; // YYYY-MM-DD
  period: string; // YYYY-MM
  method: string;
  notes: string;
};
type FeeForm = { studentId: string; courseId: string; amount: string; currency: string; frequency: Frequency };

/* ---------------- utilidades ---------------- */

const METHODS = ["Transferencia", "PayPal", "Tarjeta", "Efectivo", "Bizum", "Wise", "Otro"];

const pad = (n: number) => String(n).padStart(2, "0");
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const thisMonth = () => today().slice(0, 7);
const shiftMonth = (ym: string, delta: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
/** Mes al que corresponde un pago: el periodo indicado o, si falta, el mes en que se cobró. */
const monthOf = (p: Payment) => p.period || p.paidAt.slice(0, 7);

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
const fmtMonth = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
};
const studentName = (s: { name: string | null; email: string | null }) => s.name || s.email || "Sin nombre";

/** Suma importes agrupando por moneda (nunca mezcla monedas). */
const totalsByCurrency = (list: Payment[]) => {
  const map = new Map<string, number>();
  for (const p of list) map.set(p.currency, (map.get(p.currency) ?? 0) + Number(p.amount));
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
};

type FeeStatus = { state: "ok" | "partial" | "pending"; paid: number; remaining: number };

/**
 * Estado de una cuota en el periodo de `month`: suma lo pagado (en la moneda de la cuota)
 * dentro del periodo y lo compara con el monto acordado.
 *  - MENSUAL: pagos cuyo mes es `month`
 *  - TRIMESTRAL: pagos de `month` y los dos meses anteriores
 *  - UNICO: todos los pagos
 */
const feeStatus = (fee: Fee, payments: Payment[], month: string): FeeStatus => {
  const window = fee.frequency === "TRIMESTRAL" ? [month, shiftMonth(month, -1), shiftMonth(month, -2)] : [month];
  const paid = payments
    .filter(
      (p) =>
        p.studentId === fee.studentId &&
        p.courseId === fee.courseId &&
        p.currency === fee.currency &&
        (fee.frequency === "UNICO" || window.includes(monthOf(p)))
    )
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const remaining = Math.max(0, Math.round((Number(fee.amount) - paid) * 100) / 100);
  return { state: remaining === 0 ? "ok" : paid > 0 ? "partial" : "pending", paid, remaining };
};

const INPUT = "border border-secondary-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-secondary-full transition bg-white w-full";
const LABEL = "text-xs font-bold text-secondary-full";

/* ---------------- página ---------------- */

export default function ProfesorPagos() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<CourseRef[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"pagos" | "tarifas">("pagos");

  // filtros
  const [q, setQ] = useState("");
  const [fCourse, setFCourse] = useState("");
  const [fCurrency, setFCurrency] = useState("");
  const [fMonth, setFMonth] = useState("");

  // modales
  const [payForm, setPayForm] = useState<PaymentForm | null>(null);
  // Pestaña del modal de registro: pago completo (cuota) o parcial (formulario libre)
  const [payMode, setPayMode] = useState<"full" | "partial">("full");
  const [feeForm, setFeeForm] = useState<FeeForm | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchAll = async () => {
    try {
      const [p, s, c, f] = await Promise.all([
        fetch("/api/payments"),
        fetch("/api/students"),
        fetch("/api/courses"),
        fetch("/api/fees"),
      ]);
      if (p.ok) setPayments(await p.json());
      if (s.ok) setStudents(await s.json());
      if (c.ok) setCourses(await c.json());
      if (f.ok) setFees(await f.json());
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const month = thisMonth();
  const feeFor = (studentId: string, courseId: string) =>
    fees.find((f) => f.studentId === studentId && f.courseId === courseId);

  /* ---------- resumen ---------- */

  const monthTotals = useMemo(() => totalsByCurrency(payments.filter((p) => p.paidAt.slice(0, 7) === month)), [payments, month]);
  const yearTotals = useMemo(() => totalsByCurrency(payments.filter((p) => p.paidAt.slice(0, 4) === month.slice(0, 4))), [payments, month]);

  // filas alumno × curso asignado (más tarifas de cursos que ya no tenga asignados)
  const enrollments = useMemo(() => {
    const rows: { student: Student; course: CourseRef; fee?: Fee }[] = [];
    for (const s of students) {
      const ids = new Set(s.courses.map((c) => c.id));
      for (const c of s.courses) rows.push({ student: s, course: c, fee: feeFor(s.id, c.id) });
      for (const f of fees.filter((f) => f.studentId === s.id && !ids.has(f.courseId))) {
        const c = courses.find((c) => c.id === f.courseId);
        if (c) rows.push({ student: s, course: c, fee: f });
      }
    }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, fees, courses]);

  const pending = enrollments
    .filter((r): r is typeof r & { fee: Fee } => !!r.fee)
    .map((r) => ({ ...r, status: feeStatus(r.fee, payments, month) }))
    .filter((r) => r.status.state !== "ok");
  const pendingTotals = (() => {
    const map = new Map<string, number>();
    for (const r of pending) map.set(r.fee.currency, (map.get(r.fee.currency) ?? 0) + r.status.remaining);
    return [...map.entries()];
  })();

  /* ---------- filtros de la tabla de pagos ---------- */

  const filtered = payments.filter((p) => {
    if (q && !studentName(p.student).toLowerCase().includes(q.toLowerCase()) && !(p.student.email ?? "").toLowerCase().includes(q.toLowerCase())) return false;
    if (fCourse === "none" ? p.courseId : fCourse && p.courseId !== fCourse) return false;
    if (fCurrency && p.currency !== fCurrency) return false;
    if (fMonth && monthOf(p) !== fMonth) return false;
    return true;
  });
  const filteredTotals = totalsByCurrency(filtered);
  const usedCurrencies = [...new Set(payments.map((p) => p.currency))].sort();
  const hasFilters = q || fCourse || fCurrency || fMonth;

  /* ---------- acciones ---------- */

  const openNewPayment = (studentId = "", courseId = "") => {
    const fee = studentId && courseId ? feeFor(studentId, courseId) : undefined;
    setPayMode("full");
    setPayForm({
      studentId,
      courseId,
      amount: fee ? String(Number(fee.amount)) : "",
      currency: fee?.currency ?? "EUR",
      paidAt: today(),
      period: month,
      method: "",
      notes: "",
    });
  };

  const openEditPayment = (p: Payment) =>
    setPayForm({
      id: p.id,
      studentId: p.studentId,
      courseId: p.courseId ?? "",
      amount: String(Number(p.amount)),
      currency: p.currency,
      paidAt: new Date(p.paidAt).toLocaleDateString("sv-SE"), // YYYY-MM-DD en hora local
      period: p.period ?? "",
      method: p.method ?? "",
      notes: p.notes ?? "",
    });

  /** Al elegir alumno o curso en un pago nuevo, se rellena con su tarifa. */
  const updatePayForm = (patch: Partial<PaymentForm>) =>
    setPayForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (!prev.id && ("studentId" in patch || "courseId" in patch)) {
        if ("studentId" in patch) {
          const s = students.find((s) => s.id === patch.studentId);
          if (s && !s.courses.some((c) => c.id === next.courseId)) next.courseId = s.courses.length === 1 ? s.courses[0].id : "";
        }
        const fee = feeFor(next.studentId, next.courseId);
        if (fee) {
          next.amount = String(Number(fee.amount));
          next.currency = fee.currency;
        }
      }
      return next;
    });

  /* Pago completo: la cuota del periodo (o lo que falte si ya hubo un pago parcial) */
  const fullFee = payForm ? feeFor(payForm.studentId, payForm.courseId) : undefined;
  const fullStatus = fullFee && payForm ? feeStatus(fullFee, payments, payForm.period || month) : undefined;
  const fullAmount = fullFee && fullStatus ? (fullStatus.state === "partial" ? fullStatus.remaining : Number(fullFee.amount)) : 0;

  const savePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payForm) return;
    const isFull = !payForm.id && payMode === "full";
    if (isFull && !fullFee) return;
    setSaving(true);
    try {
      const body = isFull
        ? {
            studentId: payForm.studentId,
            courseId: payForm.courseId,
            amount: fullAmount,
            currency: fullFee!.currency,
            paidAt: new Date(`${today()}T12:00:00`).toISOString(),
            period: payForm.period || month,
            method: payForm.method,
            notes: payForm.notes,
          }
        : { ...payForm, paidAt: new Date(`${payForm.paidAt}T12:00:00`).toISOString() };
      const res = await fetch(payForm.id ? `/api/payments/${payForm.id}` : "/api/payments", {
        method: payForm.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setPayForm(null);
        fetchAll();
      } else {
        alert((await res.json()).error ?? "Error al guardar el pago");
      }
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  const deletePayment = async () => {
    if (!payForm?.id || !confirm("¿Eliminar este pago del registro?")) return;
    const res = await fetch(`/api/payments/${payForm.id}`, { method: "DELETE" });
    if (res.ok) {
      setPayForm(null);
      fetchAll();
    } else alert("Error al eliminar");
  };

  const saveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeForm) return;
    setSaving(true);
    try {
      const res = await fetch("/api/fees", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(feeForm),
      });
      if (res.ok) {
        setFeeForm(null);
        fetchAll();
      } else {
        alert((await res.json()).error ?? "Error al guardar la cuota");
      }
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  const deleteFee = async () => {
    if (!feeForm || !confirm("¿Quitar la cuota de este alumno en este curso? Los pagos ya registrados se mantienen.")) return;
    const res = await fetch(`/api/fees?studentId=${feeForm.studentId}&courseId=${feeForm.courseId}`, { method: "DELETE" });
    if (res.ok) {
      setFeeForm(null);
      fetchAll();
    } else alert("Error al quitar la cuota");
  };

  /* ---------------- render ---------------- */

  const payStudent = students.find((s) => s.id === payForm?.studentId);
  const otherCourses = courses.filter((c) => !payStudent?.courses.some((sc) => sc.id === c.id));

  return (
    <div className="flex flex-col gap-6 animate-fade-in w-full relative">
      <div className="flex justify-between items-center border-b border-secondary-200/40 pb-4 gap-3">
        <div>
          <h1 className="font-black text-[32px] text-secondary-full tracking-tight">Pagos</h1>
          <p className="text-sm text-neutral-500">Registro de cobros. Aquí no se cobra nada, solo se anota lo recibido.</p>
        </div>
        <button
          onClick={() => openNewPayment()}
          className="bg-primary-full text-white px-4 py-2 rounded-lg font-semibold shadow-sm hover:opacity-90 transition shrink-0"
        >
          + Registrar pago
        </button>
      </div>

      {loading ? (
        <div className="text-center py-10 text-neutral-500">Cargando pagos...</div>
      ) : (
        <>
          {/* Resumen */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SummaryCard title={`Cobrado en ${fmtMonth(month)}`} totals={monthTotals} empty="Sin cobros este mes" />
            <SummaryCard title={`Cobrado en ${month.slice(0, 4)}`} totals={yearTotals} empty="Sin cobros este año" />
            <div className="bg-white p-5 rounded-xl border border-secondary-200 shadow-sm flex flex-col gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-secondary-400">Pendiente este periodo</p>
              <p className="text-2xl font-black text-secondary-full">
                {pending.length} <span className="text-sm font-semibold text-neutral-500">{pending.length === 1 ? "cuota" : "cuotas"}</span>
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold text-primary-full">
                {pendingTotals.map(([cur, v]) => <span key={cur}>{money(v, cur)}</span>)}
              </div>
              {pending.length > 0 && (
                <button onClick={() => setTab("tarifas")} className="text-xs font-semibold text-secondary-400 hover:text-primary-full text-left mt-auto cursor-pointer">
                  Ver pendientes →
                </button>
              )}
            </div>
          </div>

          {/* Pestañas */}
          <div className="flex items-center bg-secondary-200/40 p-1 rounded-lg self-start">
            {([
              { id: "pagos", label: `Pagos (${payments.length})` },
              { id: "tarifas", label: "Cuotas y estado" },
            ] as const).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-1.5 rounded-md text-sm font-semibold transition cursor-pointer ${
                  tab === t.id ? "bg-white text-secondary-full shadow-sm" : "text-secondary-400 hover:text-secondary-full"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "pagos" ? (
            <div className="flex flex-col gap-4">
              {/* Filtros */}
              <div className="flex flex-wrap gap-3 items-end">
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar alumno…" className={`${INPUT} max-w-[240px]`} />
                <select value={fCourse} onChange={(e) => setFCourse(e.target.value)} className={`${INPUT} max-w-[220px]`}>
                  <option value="">Todos los cursos</option>
                  <option value="none">Sin curso</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
                <select value={fCurrency} onChange={(e) => setFCurrency(e.target.value)} className={`${INPUT} max-w-[150px]`}>
                  <option value="">Todas las monedas</option>
                  {usedCurrencies.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="month" value={fMonth} onChange={(e) => setFMonth(e.target.value)} title="Mes que cubre" className={`${INPUT} max-w-[170px]`} />
                {hasFilters && (
                  <button onClick={() => { setQ(""); setFCourse(""); setFCurrency(""); setFMonth(""); }} className="text-xs font-semibold text-secondary-400 hover:text-primary-full px-2 py-2 cursor-pointer">
                    Limpiar filtros
                  </button>
                )}
              </div>

              {payments.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-xl border border-dashed border-secondary-300 text-neutral-500">
                  Aún no hay pagos registrados.
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-secondary-200 shadow-sm overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-secondary-200 text-left text-[11px] uppercase tracking-wider text-secondary-400">
                        <th className="font-bold px-4 py-3">Fecha</th>
                        <th className="font-bold px-4 py-3">Alumno</th>
                        <th className="font-bold px-4 py-3 hidden md:table-cell">Curso</th>
                        <th className="font-bold px-4 py-3 hidden lg:table-cell">Periodo</th>
                        <th className="font-bold px-4 py-3 hidden lg:table-cell">Método</th>
                        <th className="font-bold px-4 py-3 text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((p) => (
                        <tr key={p.id} onClick={() => openEditPayment(p)} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-100/60 cursor-pointer transition">
                          <td className="px-4 py-3 whitespace-nowrap text-neutral-500">{fmtDate(p.paidAt)}</td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-secondary-full">{studentName(p.student)}</p>
                            {p.notes && <p className="text-xs text-neutral-400 truncate max-w-[260px]">{p.notes}</p>}
                          </td>
                          <td className="px-4 py-3 hidden md:table-cell text-secondary-full">{p.course?.title ?? <span className="text-neutral-400">—</span>}</td>
                          <td className="px-4 py-3 hidden lg:table-cell text-neutral-500 capitalize whitespace-nowrap">{p.period ? fmtMonth(p.period) : "—"}</td>
                          <td className="px-4 py-3 hidden lg:table-cell text-neutral-500">{p.method ?? "—"}</td>
                          <td className="px-4 py-3 text-right font-bold text-secondary-full whitespace-nowrap">{money(p.amount, p.currency)}</td>
                        </tr>
                      ))}
                      {filtered.length === 0 && (
                        <tr><td colSpan={6} className="px-4 py-8 text-center text-neutral-400 italic">Ningún pago coincide con los filtros.</td></tr>
                      )}
                    </tbody>
                    {filtered.length > 0 && (
                      <tfoot>
                        <tr className="border-t border-secondary-200 bg-secondary-100/40">
                          <td colSpan={6} className="px-4 py-3 text-right">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-secondary-400 mr-3">
                              Total {hasFilters ? "filtrado" : ""}
                            </span>
                            {filteredTotals.map(([cur, v]) => (
                              <span key={cur} className="font-black text-secondary-full ml-4 whitespace-nowrap">{money(v, cur)}</span>
                            ))}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              )}
            </div>
          ) : (
            /* -------- Tarifas y estado -------- */
            enrollments.length === 0 ? (
              <div className="text-center py-10 bg-white rounded-xl border border-dashed border-secondary-300 text-neutral-500">
                No hay alumnos con cursos asignados.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-secondary-200 shadow-sm overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-[11px] uppercase tracking-wider text-secondary-400">
                      <th className="font-bold px-4 py-3">Alumno</th>
                      <th className="font-bold px-4 py-3">Curso</th>
                      <th className="font-bold px-4 py-3">Cuota</th>
                      <th className="font-bold px-4 py-3 hidden md:table-cell">Último pago</th>
                      <th className="font-bold px-4 py-3">Estado</th>
                      <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrollments.map(({ student, course, fee }) => {
                      const last = payments.find((p) => p.studentId === student.id && p.courseId === course.id);
                      const status = fee ? feeStatus(fee, payments, month) : null;
                      return (
                        <tr key={`${student.id}-${course.id}`} className="border-b border-secondary-100 last:border-0">
                          <td className="px-4 py-3 font-bold text-secondary-full">{studentName(student)}</td>
                          <td className="px-4 py-3 text-secondary-full">{course.title}</td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() =>
                                setFeeForm({
                                  studentId: student.id,
                                  courseId: course.id,
                                  amount: fee ? String(Number(fee.amount)) : "",
                                  currency: fee?.currency ?? "EUR",
                                  frequency: fee?.frequency ?? "MENSUAL",
                                })
                              }
                              className="text-left hover:text-primary-full cursor-pointer group"
                              title="Editar cuota"
                            >
                              {fee ? (
                                <>
                                  <span className="font-semibold text-secondary-full group-hover:text-primary-full">{money(fee.amount, fee.currency)}</span>
                                  <span className="text-xs text-neutral-400 ml-1.5">{FREQ_LABEL[fee.frequency]}</span>
                                </>
                              ) : (
                                <span className="text-xs font-semibold text-secondary-400 group-hover:text-primary-full">+ Definir cuota</span>
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-3 hidden md:table-cell text-neutral-500 whitespace-nowrap">
                            {last ? <>{fmtDate(last.paidAt)} · {money(last.amount, last.currency)}</> : "—"}
                          </td>
                          <td className="px-4 py-3">
                            {!status || !fee ? (
                              <span className="text-[11px] font-bold px-2 py-1 rounded-md bg-secondary-200/50 text-secondary-400">Sin cuota</span>
                            ) : status.state === "ok" ? (
                              <span className="text-[11px] font-bold px-2 py-1 rounded-md bg-emerald-50 text-emerald-700">Al día</span>
                            ) : status.state === "partial" ? (
                              <span className="text-[11px] font-bold px-2 py-1 rounded-md bg-amber-50 text-amber-700 whitespace-nowrap" title={`Pagado ${money(status.paid, fee.currency)} de ${money(fee.amount, fee.currency)}`}>
                                Parcial · falta {money(status.remaining, fee.currency)}
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold px-2 py-1 rounded-md bg-primary-full/10 text-primary-full">Pendiente</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => openNewPayment(student.id, course.id)}
                              className="text-xs font-semibold text-primary-full hover:underline whitespace-nowrap cursor-pointer"
                            >
                              Registrar pago →
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          )}
        </>
      )}

      {/* -------- Modal: pago -------- */}
      {payForm && (
        <Modal title={payForm.id ? "Editar pago" : "Registrar pago"} onClose={() => setPayForm(null)}>
          <form onSubmit={savePayment} className="flex flex-col gap-4">
            {!payForm.id && (
              <div className="grid grid-cols-2 bg-secondary-200/40 p-1 rounded-lg">
                {([
                  { id: "full", label: "Pago completo" },
                  { id: "partial", label: "Pago parcial" },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPayMode(t.id)}
                    className={`py-1.5 rounded-md text-sm font-semibold transition cursor-pointer ${
                      payMode === t.id ? "bg-white text-secondary-full shadow-sm" : "text-secondary-400 hover:text-secondary-full"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-col gap-1">
              <label className={LABEL}>Alumno</label>
              <select required value={payForm.studentId} onChange={(e) => updatePayForm({ studentId: e.target.value })} className={INPUT}>
                <option value="">Selecciona un alumno…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{studentName(s)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL}>Curso</label>
              <select value={payForm.courseId} onChange={(e) => updatePayForm({ courseId: e.target.value })} className={INPUT}>
                <option value="">Sin curso / general</option>
                {payStudent && payStudent.courses.length > 0 && (
                  <optgroup label="Cursos del alumno">
                    {payStudent.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </optgroup>
                )}
                <optgroup label={payStudent ? "Otros cursos" : "Cursos"}>
                  {otherCourses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </optgroup>
              </select>
            </div>
            {payMode === "full" && !payForm.id ? (
              /* ---- Pago completo ---- */
              !payForm.studentId || !payForm.courseId ? (
                <p className="text-sm text-neutral-500 bg-secondary-100/60 rounded-lg p-4">Elige alumno y curso para ver su cuota.</p>
              ) : !fullFee || !fullStatus ? (
                <div className="text-sm bg-secondary-100/60 rounded-lg p-4 flex flex-col gap-2">
                  <p className="text-secondary-full">Este alumno no tiene cuota definida para este curso.</p>
                  <p className="text-neutral-500 text-xs">Defínela en <b>Gestionar alumno</b> o registra el importe en <b>Pago parcial</b>.</p>
                  <button type="button" onClick={() => setPayMode("partial")} className="self-start text-xs font-semibold text-primary-full hover:underline cursor-pointer">
                    Ir a pago parcial →
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="rounded-xl border border-secondary-200 bg-secondary-100/50 p-4 flex flex-col gap-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-secondary-400">Se registrará</p>
                    <p className="text-3xl font-black text-secondary-full">{money(fullAmount, fullFee.currency)}</p>
                    <p className="text-xs text-neutral-500">
                      Cuota {FREQ_LABEL[fullFee.frequency].toLowerCase()} de {money(fullFee.amount, fullFee.currency)} · cobrado hoy
                    </p>
                    {fullStatus.state === "partial" && (
                      <p className="text-xs font-semibold text-amber-700 mt-1">
                        Ya pagó {money(fullStatus.paid, fullFee.currency)} en este periodo: se registra solo lo que falta.
                      </p>
                    )}
                    {fullStatus.state === "ok" && (
                      <p className="text-xs font-semibold text-amber-700 mt-1">
                        Este periodo ya está pagado. Revisa el mes si es un pago adelantado.
                      </p>
                    )}
                  </div>
                  {fullFee.frequency !== "UNICO" && (
                    <div className="flex flex-col gap-1">
                      <label className={LABEL}>Mes que cubre</label>
                      <input required type="month" value={payForm.period} onChange={(e) => updatePayForm({ period: e.target.value })} className={INPUT} />
                    </div>
                  )}
                </div>
              )
            ) : (
              /* ---- Pago parcial / edición ---- */
              <>
              <div className="grid grid-cols-[1fr_120px] gap-3">
                <div className="flex flex-col gap-1">
                  <label className={LABEL}>Monto</label>
                  <input required inputMode="decimal" value={payForm.amount} onChange={(e) => updatePayForm({ amount: e.target.value })} placeholder="0,00" className={INPUT} />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={LABEL}>Moneda</label>
                  <CurrencyInput value={payForm.currency} onChange={(currency) => updatePayForm({ currency })} />
                </div>
              </div>
              {!payForm.id && payForm.studentId && payForm.courseId && feeFor(payForm.studentId, payForm.courseId) && (
                <p className="text-xs text-neutral-500 -mt-2">Rellenado con la cuota acordada. Puedes cambiarlo si este pago fue distinto.</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className={LABEL}>Fecha de cobro</label>
                  <input required type="date" value={payForm.paidAt} onChange={(e) => updatePayForm({ paidAt: e.target.value })} className={INPUT} />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={LABEL}>Mes que cubre</label>
                  <input type="month" value={payForm.period} onChange={(e) => updatePayForm({ period: e.target.value })} className={INPUT} />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className={LABEL}>Método (opcional)</label>
                <input list="payment-methods" value={payForm.method} onChange={(e) => updatePayForm({ method: e.target.value })} placeholder="Transferencia, PayPal…" className={INPUT} />
                <datalist id="payment-methods">{METHODS.map((m) => <option key={m} value={m} />)}</datalist>
              </div>
              <div className="flex flex-col gap-1">
                <label className={LABEL}>Notas (opcional)</label>
                <textarea value={payForm.notes} onChange={(e) => updatePayForm({ notes: e.target.value })} className={`${INPUT} min-h-[70px]`} />
              </div>
              </>
            )}
            <div className="flex items-center gap-3 pt-2">
              {payForm.id && (
                <button type="button" onClick={deletePayment} className="text-sm font-semibold text-red-500 hover:text-red-600 cursor-pointer">
                  Eliminar
                </button>
              )}
              <button type="button" onClick={() => setPayForm(null)} className="ml-auto text-secondary-400 font-medium hover:text-secondary-full transition px-4 py-2 cursor-pointer">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || (!payForm.id && payMode === "full" && !fullFee)}
                className="bg-primary-full text-white px-6 py-2 rounded-lg font-semibold shadow-sm hover:opacity-90 transition disabled:opacity-50 cursor-pointer disabled:cursor-default"
              >
                {saving ? "Guardando…" : !payForm.id && payMode === "full" ? "Continuar" : "Guardar"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* -------- Modal: tarifa -------- */}
      {feeForm && (
        <Modal
          title="Cuota del alumno"
          subtitle={`${studentName(students.find((s) => s.id === feeForm.studentId) ?? { name: null, email: null })} · ${courses.find((c) => c.id === feeForm.courseId)?.title ?? ""}`}
          onClose={() => setFeeForm(null)}
        >
          <form onSubmit={saveFee} className="flex flex-col gap-4">
            <div className="grid grid-cols-[1fr_120px] gap-3">
              <div className="flex flex-col gap-1">
                <label className={LABEL}>Monto acordado</label>
                <input required inputMode="decimal" value={feeForm.amount} onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })} placeholder="0,00" className={INPUT} />
              </div>
              <div className="flex flex-col gap-1">
                <label className={LABEL}>Moneda</label>
                <CurrencyInput value={feeForm.currency} onChange={(currency) => setFeeForm({ ...feeForm, currency })} />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL}>Frecuencia</label>
              <select value={feeForm.frequency} onChange={(e) => setFeeForm({ ...feeForm, frequency: e.target.value as Frequency })} className={INPUT}>
                {FREQUENCIES.map((f) => <option key={f} value={f}>{FREQ_LABEL[f]}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-3 pt-2">
              {feeFor(feeForm.studentId, feeForm.courseId) && (
                <button type="button" onClick={deleteFee} className="text-sm font-semibold text-red-500 hover:text-red-600 cursor-pointer">
                  Quitar cuota
                </button>
              )}
              <button type="button" onClick={() => setFeeForm(null)} className="ml-auto text-secondary-400 font-medium hover:text-secondary-full transition px-4 py-2 cursor-pointer">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="bg-primary-full text-white px-6 py-2 rounded-lg font-semibold shadow-sm hover:opacity-90 transition disabled:opacity-50 cursor-pointer">
                {saving ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

/* ---------------- componentes ---------------- */

function SummaryCard({ title, totals, empty }: { title: string; totals: [string, number][]; empty: string }) {
  return (
    <div className="bg-white p-5 rounded-xl border border-secondary-200 shadow-sm flex flex-col gap-2">
      <p className="text-[11px] font-bold uppercase tracking-wider text-secondary-400 first-letter:uppercase">{title}</p>
      {totals.length === 0 ? (
        <p className="text-sm text-neutral-400 italic">{empty}</p>
      ) : (
        <div className="flex flex-col gap-0.5">
          {totals.map(([cur, v], i) => (
            <p key={cur} className={i === 0 ? "text-2xl font-black text-secondary-full" : "text-sm font-bold text-secondary-full"}>
              {money(v, cur)}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function CurrencyInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <>
      <input
        required
        list="currency-codes"
        value={value}
        maxLength={3}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
        className={`${INPUT} uppercase font-semibold`}
      />
      <datalist id="currency-codes">{CURRENCIES.map((c) => <option key={c} value={c} />)}</datalist>
    </>
  );
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-secondary-full/30 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-slide-in max-h-[90vh] overflow-y-auto" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-xl font-bold text-secondary-full">{title}</h2>
            {subtitle && <p className="text-sm text-neutral-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-secondary-full text-lg leading-none cursor-pointer" aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}
