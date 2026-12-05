"use client";

import { useEffect, useRef, useState } from "react";

export interface SwitcherCourse {
  id: string;
  title: string;
  coverImage?: string | null;
  lessons?: unknown[];
}

interface Props {
  courses: SwitcherCourse[];
  activeId?: string;
  onChange: (course: SwitcherCourse) => void;
}

function CourseThumb({ course, size = "md" }: { course: SwitcherCourse; size?: "md" | "sm" }) {
  const dim = size === "md" ? "size-11 text-[17px]" : "size-9 text-[14px]";
  if (course.coverImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={course.coverImage} alt="" className={`${dim} shrink-0 rounded-lg object-cover border border-secondary-200/40`} />
    );
  }
  const initials = course.title
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span className={`${dim} shrink-0 rounded-lg bg-secondary-full text-primary-full font-black flex items-center justify-center`}>
      {initials || "C"}
    </span>
  );
}

const lessonCount = (c: SwitcherCourse) => {
  const n = c.lessons?.length ?? 0;
  return `${n} ${n === 1 ? "lección" : "lecciones"}`;
};

/** Selector del curso activo para la barra lateral del alumno. Si solo hay un curso se muestra como cabecera fija. */
export default function CourseSwitcher({ courses, activeId, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const active = courses.find((c) => c.id === activeId) ?? courses[0];
  const canSwitch = courses.length > 1;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    const idx = Math.max(0, courses.findIndex((c) => c.id === active?.id));
    optionRefs.current[idx]?.focus();
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, courses, active?.id]);

  if (!active) return null;

  const onListKey = (e: React.KeyboardEvent) => {
    const i = optionRefs.current.findIndex((el) => el === document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const d = e.key === "ArrowDown" ? 1 : -1;
      optionRefs.current[(i + d + courses.length) % courses.length]?.focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative w-full shrink-0">
      <button
        type="button"
        disabled={!canSwitch}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all duration-200 ${
          open
            ? "bg-white border-primary-full/50 shadow-md"
            : "bg-white/70 border-secondary-200/60 shadow-sm"
        } ${canSwitch ? "cursor-pointer hover:bg-white hover:border-secondary-200 hover:shadow-md" : "cursor-default"}`}
      >
        <CourseThumb course={active} />
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8aa2ba]">
            {canSwitch ? `Curso actual · ${courses.length} cursos` : "Tu curso"}
          </span>
          <span className="block font-bold text-[15px] leading-tight text-secondary-full line-clamp-2">{active.title}</span>
        </span>
        {canSwitch && (
          <span
            className={`size-7 shrink-0 flex items-center justify-center rounded-lg transition-all duration-200 ${
              open ? "bg-primary-full text-white rotate-180" : "bg-secondary-100 text-secondary-400"
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
            </svg>
          </span>
        )}
      </button>

      {canSwitch && (
        <div
          role="listbox"
          aria-label="Cambiar de curso"
          onKeyDown={onListKey}
          className={`absolute left-0 right-0 top-full mt-2 z-30 origin-top bg-white rounded-xl border border-secondary-200/70 shadow-xl p-1.5 transition-all duration-150 ${
            open ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1 pointer-events-none"
          }`}
        >
          <p className="px-2.5 pt-1.5 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#8aa2ba]">Tus cursos</p>
          <div className="flex flex-col gap-0.5 max-h-[50vh] overflow-y-auto">
            {courses.map((course, i) => {
              const selected = course.id === active.id;
              return (
                <button
                  key={course.id}
                  ref={(el) => {
                    optionRefs.current[i] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  tabIndex={open ? 0 : -1}
                  onClick={() => {
                    setOpen(false);
                    if (!selected) onChange(course);
                  }}
                  className={`group w-full flex items-center gap-3 p-2 rounded-lg text-left outline-none transition-colors cursor-pointer ${
                    selected ? "bg-secondary-100" : "hover:bg-secondary-100/70 focus-visible:bg-secondary-100/70"
                  }`}
                >
                  <CourseThumb course={course} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-sm leading-snug truncate ${
                        selected ? "font-bold text-primary-full" : "font-semibold text-secondary-full group-hover:text-primary-full"
                      }`}
                    >
                      {course.title}
                    </span>
                    <span className="block text-xs text-neutral-500">{lessonCount(course)}</span>
                  </span>
                  {selected && (
                    <svg className="w-4 h-4 shrink-0 text-primary-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
