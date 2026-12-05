"use client";

import { useEffect, useState } from "react";

export type ReaderWidth = "narrow" | "normal" | "wide";

/** Ancho máximo de la columna de lectura para cada opción. */
export const READER_MAX_WIDTH: Record<ReaderWidth, number> = {
  narrow: 680,
  normal: 860,
  wide: 1160,
};

const SCALES = [0.85, 0.92, 1, 1.1, 1.2, 1.35];
const DEFAULT_SCALE_INDEX = 2;
const STORAGE_KEY = "italianaimenti:reader";

/** Preferencias de lectura del alumno, guardadas en el navegador. */
export function useReaderPrefs() {
  const [width, setWidth] = useState<ReaderWidth>("normal");
  const [scaleIndex, setScaleIndex] = useState(DEFAULT_SCALE_INDEX);
  const [readingMode, setReadingMode] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- leer localStorage solo es posible tras montar
      if (saved.width in READER_MAX_WIDTH) setWidth(saved.width);
      if (Number.isInteger(saved.scaleIndex) && SCALES[saved.scaleIndex]) setScaleIndex(saved.scaleIndex);
      if (typeof saved.readingMode === "boolean") setReadingMode(saved.readingMode);
    } catch {
      /* preferencias corruptas: usar valores por defecto */
    }
  }, []);

  const persist = (w: ReaderWidth, s: number, r = readingMode) =>
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ width: w, scaleIndex: s, readingMode: r }));

  return {
    width,
    scale: SCALES[scaleIndex],
    maxWidth: READER_MAX_WIDTH[width],
    canShrink: scaleIndex > 0,
    canGrow: scaleIndex < SCALES.length - 1,
    readingMode,
    toggleReadingMode: () => {
      setReadingMode(!readingMode);
      persist(width, scaleIndex, !readingMode);
    },
    setWidth: (w: ReaderWidth) => {
      setWidth(w);
      persist(w, scaleIndex);
    },
    shrink: () => {
      const s = Math.max(0, scaleIndex - 1);
      setScaleIndex(s);
      persist(width, s);
    },
    grow: () => {
      const s = Math.min(SCALES.length - 1, scaleIndex + 1);
      setScaleIndex(s);
      persist(width, s);
    },
    resetScale: () => {
      setScaleIndex(DEFAULT_SCALE_INDEX);
      persist(width, DEFAULT_SCALE_INDEX);
    },
  };
}

type Prefs = ReturnType<typeof useReaderPrefs>;

const WIDTH_OPTIONS: { value: ReaderWidth; label: string; bar: string }[] = [
  { value: "narrow", label: "Ancho estrecho", bar: "w-[6px]" },
  { value: "normal", label: "Ancho normal", bar: "w-[10px]" },
  { value: "wide", label: "Ancho amplio", bar: "w-[14px]" },
];

const btn =
  "h-8 min-w-8 px-1.5 flex items-center justify-center rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default";

/** Barra flotante para ajustar el ancho de lectura y el tamaño del texto. */
export default function ReaderControls({ prefs }: { prefs: Prefs }) {
  const compact = prefs.readingMode;
  return (
    <div
      role="toolbar"
      aria-label="Preferencias de lectura"
      className={`group/reader flex items-center rounded-xl p-1 transition-all duration-300 ${
        compact
          ? "bg-transparent border border-transparent text-[#8a5a1c] opacity-50 hover:opacity-100 hover:bg-[#fbf5e7]/95 hover:border-[#e6d6b4] hover:shadow-sm focus-within:opacity-100"
          : "bg-white/90 backdrop-blur border border-secondary-200/60 shadow-sm text-secondary-400"
      }`}
    >
      {/* Controles secundarios: en modo lectura se esconden y solo aparecen al pasar el ratón (escritorio) */}
      <div
        className={`items-center gap-0.5 transition-all duration-300 ${
          compact
            ? "hidden md:flex max-w-0 opacity-0 overflow-hidden group-hover/reader:max-w-[420px] group-hover/reader:opacity-100 focus-within:max-w-[420px] focus-within:opacity-100"
            : "flex"
        }`}
      >
      {/* Ancho de la columna (solo tiene efecto en pantallas grandes) */}
      <div className="hidden lg:flex items-center gap-0.5">
        {WIDTH_OPTIONS.map((o) => {
          const active = prefs.width === o.value;
          return (
            <button
              key={o.value}
              type="button"
              title={o.label}
              aria-label={o.label}
              aria-pressed={active}
              onClick={() => prefs.setWidth(o.value)}
              className={`${btn} ${active ? "bg-secondary-100 text-primary-full" : "hover:bg-secondary-100 hover:text-secondary-full"}`}
            >
              {/* Icono: líneas de texto entre dos márgenes */}
              <span className="flex items-center gap-[3px]">
                <span className="w-[2px] h-4 rounded-full bg-current opacity-40" />
                <span className="flex flex-col gap-[3px]">
                  <span className={`${o.bar} h-[2px] rounded-full bg-current`} />
                  <span className={`${o.bar} h-[2px] rounded-full bg-current`} />
                  <span className={`${o.bar} h-[2px] rounded-full bg-current`} />
                </span>
                <span className="w-[2px] h-4 rounded-full bg-current opacity-40" />
              </span>
            </button>
          );
        })}
        <span className="w-px h-5 bg-secondary-200 mx-1" />
      </div>

      {/* Tamaño del texto */}
      <button
        type="button"
        title="Reducir texto"
        aria-label="Reducir texto"
        disabled={!prefs.canShrink}
        onClick={prefs.shrink}
        className={`${btn} hover:bg-secondary-100 hover:text-secondary-full font-bold text-[13px]`}
      >
        A<span className="text-[10px] ml-px">−</span>
      </button>
      <button
        type="button"
        title="Restablecer tamaño"
        onClick={prefs.resetScale}
        className={`${btn} text-[11px] font-semibold tabular-nums w-11 ${
          prefs.scale === 1 ? "text-secondary-400" : "text-primary-full hover:bg-secondary-100"
        }`}
      >
        {Math.round(prefs.scale * 100)}%
      </button>
      <button
        type="button"
        title="Ampliar texto"
        aria-label="Ampliar texto"
        disabled={!prefs.canGrow}
        onClick={prefs.grow}
        className={`${btn} hover:bg-secondary-100 hover:text-secondary-full font-bold text-[17px]`}
      >
        A<span className="text-[11px] ml-px">+</span>
      </button>

      <span className="w-px h-5 bg-secondary-200 mx-1" />
      </div>

      {/* Modo lectura: fondo cálido y texto suave, como en un lector electrónico */}
      <button
        type="button"
        title={prefs.readingMode ? "Desactivar modo lectura" : "Modo lectura: fondo cálido y texto suave"}
        aria-label="Modo lectura"
        aria-pressed={prefs.readingMode}
        onClick={prefs.toggleReadingMode}
        className={`${btn} gap-1.5 ${
          prefs.readingMode ? "text-[#8a5a1c] hover:bg-[#f1e4c3]" : "hover:bg-secondary-100 hover:text-secondary-full"
        }`}
      >
        {prefs.readingMode ? (
          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.25 12s3.75-7 9.75-7 9.75 7 9.75 7-3.75 7-9.75 7-9.75-7-9.75-7z" />
            <circle cx="12" cy="12" r="3" fill="currentColor" strokeWidth={2} />
          </svg>
        ) : (
          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.25 12s3.75-7 9.75-7 9.75 7 9.75 7-3.75 7-9.75 7-9.75-7-9.75-7z" />
            <circle cx="12" cy="12" r="3" strokeWidth={2} />
          </svg>
        )}
        {!compact && <span className="hidden sm:inline text-[12px] font-semibold pr-0.5">Lectura</span>}
      </button>
    </div>
  );
}
