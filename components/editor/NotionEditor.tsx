"use client";

import { useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import AutoTextarea from "./AutoTextarea";

/* ------------------------------------------------------------------ */
/* Modelo                                                              */
/* ------------------------------------------------------------------ */

export type BlockType = "p" | "h1" | "h2" | "h3" | "quote" | "divider" | "image" | "footnote";

export interface Block {
  id: string;
  type: BlockType;
  /** Texto del bloque. En imágenes es el pie de foto (alt). */
  text: string;
  url?: string;
  fnId?: string;
}

let seq = 0;
const uid = () => `b${Date.now().toString(36)}${(seq++).toString(36)}`;
const isTextType = (t: BlockType) => t !== "divider" && t !== "image";
const newBlock = (type: BlockType = "p", text = "", extra: Partial<Block> = {}): Block => ({ id: uid(), type, text, ...extra });

/* ------------------------------------------------------------------ */
/* Markdown <-> bloques                                                */
/* Solo se usan las construcciones que entiende la vista del alumno    */
/* (app/estudiante_test y app/campus): #, ##, ###, ```destacado```,    */
/* ---, ![alt](url), notas [^id]: ... :[^id] y formato en línea.       */
/* ------------------------------------------------------------------ */

function chunkToBlock(t: string): Block | null {
  if (!t) return null;
  if (t.startsWith("```") && t.length >= 6 && t.endsWith("```")) return newBlock("quote", t.slice(3, -3).trim());
  const h = t.match(/^(#{1,3}) ([\s\S]*)$/);
  if (h) return newBlock(`h${h[1].length}` as BlockType, h[2].replace(/\n+/g, " "));
  if (/^-{3,}$/.test(t)) return newBlock("divider");
  const img = t.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
  if (img) return newBlock("image", img[1], { url: img[2] });
  const fn = t.match(/^\[\^([^\]]+)\]:\s*([\s\S]*?)(?:\s*:\[\^\1\])?$/);
  if (fn) return newBlock("footnote", fn[2], { fnId: fn[1] });
  return newBlock("p", t);
}

export function markdownToBlocks(md: string): Block[] {
  const raw = (md || "").replace(/\r\n?/g, "\n").split(/\n[ \t]*\n/);
  const blocks: Block[] = [];
  for (let i = 0; i < raw.length; i++) {
    let chunk = raw[i].trim();
    // Un destacado o una nota al pie pueden contener líneas en blanco: unir hasta su cierre.
    const fnOpen = chunk.match(/^\[\^([^\]]+)\]:/);
    const closes = (c: string) =>
      fnOpen ? c.includes(`:[^${fnOpen[1]}]`) : c.trim().endsWith("```");
    const needsClose = chunk.startsWith("```")
      ? !(chunk.length >= 6 && chunk.endsWith("```"))
      : !!fnOpen && !chunk.includes(`:[^${fnOpen[1]}]`);
    if (needsClose && raw.slice(i + 1).some(closes)) {
      while (i + 1 < raw.length) {
        const next = raw[++i];
        chunk += "\n\n" + next;
        if (closes(next)) break;
      }
      chunk = chunk.trim();
    }
    // "[^id]:" sin texto ni cierre: la vista del alumno toma el párrafo siguiente
    // como contenido de la nota (su regex consume la línea en blanco). Hacemos lo mismo.
    if (fnOpen && !chunk.includes(`:[^${fnOpen[1]}]`) && chunk.slice(fnOpen[0].length).trim() === "") {
      while (i + 1 < raw.length && !raw[i + 1].trim()) i++;
      if (i + 1 < raw.length) chunk = `${fnOpen[0]} ${raw[++i].trim()}`;
    }
    const b = chunkToBlock(chunk);
    if (b) blocks.push(b);
  }
  return blocks;
}

export function blocksToMarkdown(blocks: Block[]): string {
  const noBlankLines = (s: string) => s.replace(/\n[ \t]*\n+/g, "\n").trim();
  return blocks
    .map((b) => {
      const text = b.text.trim();
      switch (b.type) {
        case "h1":
        case "h2":
        case "h3":
          return text ? `${"#".repeat(Number(b.type[1]))} ${text.replace(/\n+/g, " ")}` : "";
        case "quote":
          return text ? "```\n" + text + "\n```" : "";
        case "divider":
          return "---";
        case "image":
          return b.url ? `![${b.text.replace(/[[\]\n]/g, " ").trim()}](${b.url})` : "";
        case "footnote":
          return text ? `[^${b.fnId}]: ${text} :[^${b.fnId}]` : `[^${b.fnId}]:`;
        default:
          return noBlankLines(b.text);
      }
    })
    .filter((s) => s !== "")
    .join("\n\n");
}

/* ------------------------------------------------------------------ */
/* Comandos "/"                                                        */
/* ------------------------------------------------------------------ */

interface Command {
  type: BlockType;
  label: string;
  hint: string;
  icon: ReactNode;
  keywords: string;
}

const ImageIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth={1.8} />
    <circle cx="8.5" cy="9.5" r="1.5" strokeWidth={1.8} />
    <path d="M21 16l-5-5-9 9" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const COMMANDS: Command[] = [
  { type: "p", label: "Texto", hint: "Empieza a escribir con texto normal.", icon: "Aa", keywords: "texto parrafo text paragraph" },
  { type: "h1", label: "Encabezado 1", hint: "Título de sección grande.", icon: "H1", keywords: "titulo encabezado heading h1" },
  { type: "h2", label: "Encabezado 2", hint: "Título de sección mediano.", icon: "H2", keywords: "titulo encabezado heading h2 subtitulo" },
  { type: "h3", label: "Encabezado 3", hint: "Título de sección pequeño.", icon: "H3", keywords: "titulo encabezado heading h3" },
  { type: "quote", label: "Destacado", hint: "Resalta una frase o explicación.", icon: "❝", keywords: "destacado cita quote callout resaltar" },
  { type: "divider", label: "Separador", hint: "Divide visualmente el contenido.", icon: "—", keywords: "separador divisor linea divider hr" },
  { type: "image", label: "Imagen", hint: "Sube una imagen o pega un enlace.", icon: ImageIcon, keywords: "imagen foto image picture" },
  { type: "footnote", label: "Nota al pie", hint: "Inserta [^n] y crea la nota.", icon: "¹", keywords: "nota pie footnote referencia" },
];

const filterCommands = (q: string) => {
  const query = q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (!query) return COMMANDS;
  return COMMANDS.filter((c) =>
    `${c.label} ${c.keywords}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(query)
  );
};

/* ------------------------------------------------------------------ */
/* Estilos por tipo                                                    */
/* ------------------------------------------------------------------ */

const TEXT_STYLE: Partial<Record<BlockType, string>> = {
  p: "text-[16px] leading-[1.75] text-neutral-1000",
  h1: "text-[30px] leading-[1.25] font-bold text-secondary-full tracking-tight",
  h2: "text-[24px] leading-[1.3] font-bold text-secondary-full tracking-tight",
  h3: "text-[20px] leading-[1.35] font-semibold text-secondary-full",
  quote: "text-[16px] leading-[1.7] italic text-secondary-full",
  footnote: "text-[14px] leading-[1.6] text-neutral-1000",
};

const ROW_SPACING: Record<BlockType, string> = {
  p: "py-[3px]",
  h1: "pt-7 pb-1",
  h2: "pt-5 pb-1",
  h3: "pt-4 pb-0.5",
  quote: "py-2",
  divider: "py-2",
  image: "py-3",
  footnote: "py-1",
};

/** Posición vertical del "+" y del asa para alinearlos con la primera línea. */
const GUTTER_TOP: Record<BlockType, string> = {
  p: "top-[6px]",
  h1: "top-[36px]",
  h2: "top-[25px]",
  h3: "top-[18px]",
  quote: "top-[18px]",
  divider: "top-[5px]",
  image: "top-[14px]",
  footnote: "top-[14px]",
};

const PLACEHOLDER: Partial<Record<BlockType, string>> = {
  p: "Escribe '/' para ver los comandos…",
  h1: "Encabezado 1",
  h2: "Encabezado 2",
  h3: "Encabezado 3",
  quote: "Texto destacado",
  footnote: "Contenido de la nota al pie",
};

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

interface Props {
  /** Markdown inicial. El editor solo lo lee al montarse: usa `key` para cambiar de documento. */
  value: string;
  onChange: (markdown: string) => void;
}

interface SlashMenu {
  blockId: string;
  start: number;
  query: string;
  index: number;
}

type FocusRequest = { id: string; start: number | "end"; end?: number };

async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  if (!res.ok) throw new Error("upload failed");
  return (await res.json()).url;
}

export default function NotionEditor({ value, onChange }: Props) {
  const [blocks, setBlocks] = useState<Block[]>(() => {
    const parsed = markdownToBlocks(value);
    return parsed.length ? parsed : [newBlock()];
  });
  // Copia síncrona de los bloques para los manejadores; se actualiza en `commit`.
  const blocksRef = useRef(blocks);

  const refs = useRef(new Map<string, HTMLTextAreaElement>());
  const pendingFocus = useRef<FocusRequest | null>(null);
  const [menu, setMenu] = useState<SlashMenu | null>(null);
  const [blockMenu, setBlockMenu] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; overId?: string; pos?: "before" | "after" } | null>(null);

  useLayoutEffect(() => {
    const req = pendingFocus.current;
    if (!req) return;
    pendingFocus.current = null;
    const el = refs.current.get(req.id);
    if (!el) return;
    el.focus();
    const start = req.start === "end" ? el.value.length : Math.min(req.start, el.value.length);
    el.setSelectionRange(start, req.end ?? start);
  });

  const commit = (next: Block[], focus?: FocusRequest) => {
    if (focus) pendingFocus.current = focus;
    blocksRef.current = next;
    setBlocks(next);
    onChange(blocksToMarkdown(next));
  };

  const update = (id: string, patch: Partial<Block>, focus?: FocusRequest) =>
    commit(blocksRef.current.map((b) => (b.id === id ? { ...b, ...patch } : b)), focus);

  const insertAfter = (id: string, inserted: Block[], focus?: FocusRequest) => {
    const list = [...blocksRef.current];
    list.splice(list.findIndex((b) => b.id === id) + 1, 0, ...inserted);
    commit(list, focus);
  };

  const remove = (id: string, focus?: FocusRequest) => {
    const list = blocksRef.current.filter((b) => b.id !== id);
    commit(list.length ? list : [newBlock()], focus);
  };

  const textNeighbour = (idx: number, dir: -1 | 1) => {
    const list = blocksRef.current;
    for (let i = idx + dir; i >= 0 && i < list.length; i += dir) if (isTextType(list[i].type)) return list[i];
    return null;
  };

  const nextFootnoteId = () => {
    const used = new Set<string>();
    for (const b of blocksRef.current) {
      if (b.fnId) used.add(b.fnId);
      for (const m of b.text.matchAll(/\[\^([^\]]+)\]/g)) used.add(m[1]);
    }
    let n = 1;
    while (used.has(String(n))) n++;
    return String(n);
  };

  /* ---------------- comandos ---------------- */

  const applyCommand = (cmd: Command, blockId: string) => {
    const m = menu;
    setMenu(null);
    const block = blocksRef.current.find((b) => b.id === blockId);
    if (!block || !m) return;
    const caret = m.start + 1 + m.query.length;
    const text = block.text.slice(0, m.start) + block.text.slice(caret);

    if (cmd.type === "footnote") {
      const id = nextFootnoteId();
      const withRef = text.slice(0, m.start) + `[^${id}]` + text.slice(m.start);
      const note = newBlock("footnote", "", { fnId: id });
      const list = blocksRef.current.map((b) => (b.id === blockId ? { ...b, text: withRef } : b));
      commit([...list, note], { id: note.id, start: 0 });
      return;
    }

    if (text.trim() === "") {
      if (isTextType(cmd.type)) {
        update(blockId, { type: cmd.type, text: "" }, { id: blockId, start: 0 });
      } else {
        const after = newBlock();
        const list = [...blocksRef.current];
        const idx = list.findIndex((b) => b.id === blockId);
        list.splice(idx, 1, newBlock(cmd.type), after);
        commit(list, cmd.type === "divider" ? { id: after.id, start: 0 } : undefined);
      }
      return;
    }

    const list = blocksRef.current.map((b) => (b.id === blockId ? { ...b, text } : b));
    const idx = list.findIndex((b) => b.id === blockId);
    const created = newBlock(cmd.type);
    const extra = cmd.type === "divider" ? [newBlock()] : [];
    list.splice(idx + 1, 0, created, ...extra);
    const focusTarget = isTextType(cmd.type) ? created : extra[0];
    commit(list, focusTarget ? { id: focusTarget.id, start: 0 } : undefined);
  };

  /* ---------------- edición de texto ---------------- */

  const handleChange = (block: Block, el: HTMLTextAreaElement) => {
    let v = el.value;
    const caret = el.selectionStart;

    // Atajos de Markdown al inicio de un párrafo, como en Notion.
    if (block.type === "p") {
      if (v === "---") {
        const after = newBlock();
        const list = [...blocksRef.current];
        list.splice(list.findIndex((b) => b.id === block.id), 1, newBlock("divider"), after);
        commit(list, { id: after.id, start: 0 });
        return;
      }
      const sc = v.match(/^(#{1,3}|>) /);
      if (sc) {
        const type: BlockType = sc[1] === ">" ? "quote" : (`h${sc[1].length}` as BlockType);
        v = v.slice(sc[0].length);
        setMenu(null);
        update(block.id, { type, text: v }, { id: block.id, start: Math.max(0, caret - sc[0].length) });
        return;
      }
    }
    if (block.type.startsWith("h")) v = v.replace(/\n/g, " ");

    // Menú "/"
    if (menu && menu.blockId === block.id) {
      const query = v.slice(menu.start + 1, caret);
      if (v[menu.start] !== "/" || caret <= menu.start || /\s/.test(query) || filterCommands(query).length === 0) setMenu(null);
      else setMenu({ ...menu, query, index: 0 });
    } else if (v[caret - 1] === "/" && (caret === 1 || /\s/.test(v[caret - 2])) && v.length > block.text.length) {
      setMenu({ blockId: block.id, start: caret - 1, query: "", index: 0 });
    }

    update(block.id, { text: v });
  };

  const wrapSelection = (block: Block, el: HTMLTextAreaElement, left: string, right = left) => {
    const { selectionStart: s, selectionEnd: e } = el;
    const t = block.text;
    if (t.slice(s - left.length, s) === left && t.slice(e, e + right.length) === right) {
      update(block.id, { text: t.slice(0, s - left.length) + t.slice(s, e) + t.slice(e + right.length) }, { id: block.id, start: s - left.length, end: e - left.length });
    } else {
      update(block.id, { text: t.slice(0, s) + left + t.slice(s, e) + right + t.slice(e) }, { id: block.id, start: s + left.length, end: e + left.length });
    }
  };

  const insertLink = (block: Block, el: HTMLTextAreaElement) => {
    const { selectionStart: s, selectionEnd: e } = el;
    const url = window.prompt("URL del enlace:");
    if (!url) return;
    const label = block.text.slice(s, e) || "enlace";
    const md = `[${label}](${url.trim()})`;
    update(block.id, { text: block.text.slice(0, s) + md + block.text.slice(e) }, { id: block.id, start: s + md.length });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>, block: Block, idx: number) => {
    const el = e.currentTarget;
    if (e.nativeEvent.isComposing) return;

    if (menu && menu.blockId === block.id) {
      const options = filterCommands(menu.query);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const d = e.key === "ArrowDown" ? 1 : -1;
        setMenu({ ...menu, index: (menu.index + d + options.length) % options.length });
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        if (options[menu.index]) applyCommand(options[menu.index], block.id);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMenu(null);
        return;
      }
    }

    const mod = e.metaKey || e.ctrlKey;
    if (mod && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === "b") { e.preventDefault(); wrapSelection(block, el, "**"); return; }
      if (k === "i") { e.preventDefault(); wrapSelection(block, el, "*"); return; }
      if (k === "k") { e.preventDefault(); insertLink(block, el); return; }
    }

    const { selectionStart: s, selectionEnd: end } = el;

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (block.text === "" && block.type !== "p") {
        update(block.id, { type: "p" }, { id: block.id, start: 0 });
        return;
      }
      if (s === 0 && block.text !== "") {
        const before = newBlock();
        const list = [...blocksRef.current];
        list.splice(idx, 0, before);
        commit(list, { id: block.id, start: 0 });
        return;
      }
      const next = newBlock("p", block.text.slice(end));
      const list = blocksRef.current.map((b) => (b.id === block.id ? { ...b, text: block.text.slice(0, s) } : b));
      list.splice(idx + 1, 0, next);
      commit(list, { id: next.id, start: 0 });
      return;
    }

    if (e.key === "Backspace" && s === 0 && end === 0) {
      if (block.type !== "p") {
        e.preventDefault();
        update(block.id, { type: "p", fnId: undefined }, { id: block.id, start: 0 });
        return;
      }
      const prev = blocksRef.current[idx - 1];
      if (!prev) return;
      e.preventDefault();
      if (!isTextType(prev.type)) {
        if (block.text === "") {
          const target = textNeighbour(idx, -1);
          remove(block.id, target ? { id: target.id, start: "end" } : undefined);
        } else {
          remove(prev.id, { id: block.id, start: 0 });
        }
        return;
      }
      const joinAt = prev.text.length;
      const list = blocksRef.current
        .map((b) => (b.id === prev.id ? { ...b, text: prev.text + block.text } : b))
        .filter((b) => b.id !== block.id);
      commit(list, { id: prev.id, start: joinAt });
      return;
    }

    if (e.key === "ArrowUp" && s === 0 && end === 0) {
      const target = textNeighbour(idx, -1);
      if (target) { e.preventDefault(); pendingFocus.current = { id: target.id, start: "end" }; setBlocks([...blocksRef.current]); }
      return;
    }
    if (e.key === "ArrowDown" && s === el.value.length) {
      const target = textNeighbour(idx, 1);
      if (target) { e.preventDefault(); pendingFocus.current = { id: target.id, start: 0 }; setBlocks([...blocksRef.current]); }
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>, block: Block) => {
    const pasted = e.clipboardData.getData("text/plain");
    if (!/\n[ \t]*\n/.test(pasted)) return;
    e.preventDefault();
    const el = e.currentTarget;
    const before = block.text.slice(0, el.selectionStart);
    const after = block.text.slice(el.selectionEnd);
    const parsed = markdownToBlocks(pasted);
    if (!parsed.length) return;
    if (after) parsed.push(newBlock("p", after));
    const lastText = [...parsed].reverse().find((b) => isTextType(b.type));
    const list = [...blocksRef.current];
    const idx = list.findIndex((b) => b.id === block.id);
    if (before === "" && block.type === "p") list.splice(idx, 1, ...parsed);
    else list.splice(idx, 1, { ...block, text: before }, ...parsed);
    commit(list, lastText ? { id: lastText.id, start: after ? 0 : "end" } : undefined);
  };

  /* ---------------- arrastrar y soltar ---------------- */

  const onDragOverRow = (e: DragEvent<HTMLDivElement>, id: string) => {
    if (!drag) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    if (drag.overId !== id || drag.pos !== pos) setDrag({ ...drag, overId: id, pos });
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!drag?.overId || drag.overId === drag.id) return setDrag(null);
    const list = [...blocksRef.current];
    const moving = list.splice(list.findIndex((b) => b.id === drag.id), 1)[0];
    let to = list.findIndex((b) => b.id === drag.overId);
    if (drag.pos === "after") to += 1;
    list.splice(to, 0, moving);
    setDrag(null);
    commit(list);
  };

  /* ---------------- render ---------------- */

  const addBelow = (id: string) => {
    const b = newBlock("p", "/");
    insertAfter(id, [b], { id: b.id, start: 1 });
    setMenu({ blockId: b.id, start: 0, query: "", index: 0 });
  };

  const clickBelow = () => {
    const last = blocksRef.current[blocksRef.current.length - 1];
    if (last && last.type === "p" && last.text === "") {
      pendingFocus.current = { id: last.id, start: 0 };
      setBlocks([...blocksRef.current]);
    } else {
      const b = newBlock();
      commit([...blocksRef.current, b], { id: b.id, start: 0 });
    }
  };

  const renderContent = (block: Block, idx: number) => {
    const textarea = (extraClass = "") => (
      <AutoTextarea
        value={block.text}
        inputRef={(el) => {
          if (el) refs.current.set(block.id, el);
          else refs.current.delete(block.id);
        }}
        placeholder={PLACEHOLDER[block.type]}
        onChange={(e) => handleChange(block, e.currentTarget)}
        onKeyDown={(e) => handleKeyDown(e, block, idx)}
        onPaste={(e) => handlePaste(e, block)}
        onBlur={() => setTimeout(() => setMenu((m) => (m?.blockId === block.id ? null : m)), 150)}
        className={`${TEXT_STYLE[block.type]} placeholder:text-secondary-200 ${
          block.type === "p" && blocks.length > 1 ? "placeholder:text-transparent focus:placeholder:text-secondary-200" : ""
        } ${extraClass}`}
      />
    );

    switch (block.type) {
      case "divider":
        return <hr className="border-t border-secondary-200 my-2" />;
      case "image":
        return <ImageBlock block={block} onChange={(patch) => update(block.id, patch)} onRemove={() => remove(block.id)} />;
      case "quote":
        return (
          <div className="border-l-4 border-primary-full bg-secondary-200/25 rounded-r-lg px-4 py-3">{textarea()}</div>
        );
      case "footnote":
        return (
          <div className="flex items-start gap-2 bg-secondary-100 border border-secondary-200/60 rounded-lg px-3 py-2">
            <span className="shrink-0 mt-[2px] text-[12px] font-bold text-primary-full bg-primary-full/10 rounded px-1.5 py-0.5">
              [^{block.fnId}]
            </span>
            {textarea()}
          </div>
        );
      default:
        return textarea();
    }
  };

  return (
    <div className="relative pb-4" onDragOver={(e) => drag && e.preventDefault()} onDrop={onDrop}>
      {blocks.map((block, idx) => {
        const options = menu?.blockId === block.id ? filterCommands(menu.query) : [];
        return (
          <div
            key={block.id}
            data-block-id={block.id}
            onDragOver={(e) => onDragOverRow(e, block.id)}
            className={`group relative ${ROW_SPACING[block.type]} ${drag?.id === block.id ? "opacity-40" : ""}`}
          >
            {/* Gutter: "+" y asa de arrastre */}
            <div
              className={`absolute -left-[52px] ${GUTTER_TOP[block.type]} hidden md:flex items-center gap-0.5 transition-opacity ${
                blockMenu === block.id ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
            >
              <button
                type="button"
                title="Añadir bloque debajo"
                onClick={() => addBelow(block.id)}
                className="size-6 flex items-center justify-center rounded text-secondary-400/70 hover:bg-secondary-200/50 hover:text-secondary-full cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth={2} d="M12 5v14M5 12h14" /></svg>
              </button>
              <div
                draggable
                title="Arrastra para mover · clic para opciones"
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", block.id);
                  const row = (e.currentTarget as HTMLElement).closest("[data-block-id]");
                  if (row) e.dataTransfer.setDragImage(row, 0, 0);
                  setDrag({ id: block.id });
                }}
                onDragEnd={() => setDrag(null)}
                onClick={() => setBlockMenu(blockMenu === block.id ? null : block.id)}
                className="size-6 flex items-center justify-center rounded text-secondary-400/70 hover:bg-secondary-200/50 hover:text-secondary-full cursor-grab active:cursor-grabbing"
              >
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 10 16">
                  {[2, 8, 14].map((y) => (
                    <g key={y}><circle cx="2.5" cy={y} r="1.4" /><circle cx="7.5" cy={y} r="1.4" /></g>
                  ))}
                </svg>
              </div>
            </div>

            {renderContent(block, idx)}

            {/* Indicador de soltar */}
            {drag?.overId === block.id && drag.id !== block.id && (
              <div className={`absolute left-0 right-0 h-[3px] rounded-full bg-primary-full/70 pointer-events-none ${drag.pos === "before" ? "-top-[2px]" : "-bottom-[2px]"}`} />
            )}

            {/* Menú de opciones del bloque */}
            {blockMenu === block.id && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setBlockMenu(null)} />
                <div className="absolute -left-[52px] top-full z-50 mt-1 w-56 bg-white rounded-lg border border-secondary-200 shadow-lg py-1 text-sm">
                  {isTextType(block.type) && (
                    <>
                      <p className="px-3 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Convertir en</p>
                      {COMMANDS.filter((c) => isTextType(c.type) && c.type !== "footnote").map((c) => (
                        <button
                          key={c.type}
                          type="button"
                          onClick={() => { update(block.id, { type: c.type, fnId: undefined }, { id: block.id, start: "end" }); setBlockMenu(null); }}
                          className={`w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-secondary-100 cursor-pointer ${block.type === c.type ? "text-primary-full font-semibold" : "text-secondary-full"}`}
                        >
                          <span className="w-6 text-center text-xs font-bold">{c.icon}</span>{c.label}
                        </button>
                      ))}
                      <div className="my-1 border-t border-secondary-200/60" />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => { insertAfter(block.id, [{ ...block, id: uid() }]); setBlockMenu(null); }}
                    className="w-full px-3 py-1.5 text-left text-secondary-full hover:bg-secondary-100 cursor-pointer"
                  >
                    Duplicar
                  </button>
                  <button
                    type="button"
                    onClick={() => { remove(block.id); setBlockMenu(null); }}
                    className="w-full px-3 py-1.5 text-left text-red-500 hover:bg-red-50 cursor-pointer"
                  >
                    Eliminar
                  </button>
                </div>
              </>
            )}

            {/* Menú "/" */}
            {menu?.blockId === block.id && options.length > 0 && (
              <div className="absolute left-0 top-full z-50 mt-1 w-72 max-h-80 overflow-y-auto bg-white rounded-lg border border-secondary-200 shadow-xl py-1.5">
                <p className="px-3 pt-0.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Bloques básicos</p>
                {options.map((c, i) => (
                  <button
                    key={c.type}
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); applyCommand(c, block.id); }}
                    onMouseEnter={() => setMenu({ ...menu, index: i })}
                    className={`w-full flex items-center gap-3 px-2 mx-1 py-1.5 rounded-md text-left cursor-pointer ${i === menu.index ? "bg-secondary-100" : ""}`}
                    style={{ width: "calc(100% - 8px)" }}
                  >
                    <span className="size-10 shrink-0 flex items-center justify-center rounded-md border border-secondary-200 bg-white text-secondary-full text-sm font-bold">
                      {c.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-secondary-full">{c.label}</span>
                      <span className="block text-xs text-neutral-400 truncate">{c.hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Zona clicable al final del documento */}
      <div className="min-h-[30vh] cursor-text" onClick={clickBelow} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bloque de imagen                                                    */
/* ------------------------------------------------------------------ */

function ImageBlock({ block, onChange, onRemove }: { block: Block; onChange: (patch: Partial<Block>) => void; onRemove: () => void }) {
  const [uploading, setUploading] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");

  const handleFile = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      onChange({ url: await uploadImage(file) });
    } catch {
      alert("No se pudo subir la imagen.");
    }
    setUploading(false);
  };

  if (!block.url) {
    return (
      <div className="rounded-lg border border-dashed border-secondary-200 bg-secondary-100/60 p-4 flex flex-col sm:flex-row gap-3 sm:items-center">
        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-white border border-secondary-200 text-sm font-medium text-secondary-full hover:border-secondary-400 cursor-pointer shrink-0">
          {ImageIcon}
          {uploading ? "Subiendo…" : "Subir imagen"}
          <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => handleFile(e.target.files?.[0])} />
        </label>
        <span className="text-xs text-neutral-400 shrink-0">o</span>
        <input
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && urlDraft.trim()) { e.preventDefault(); onChange({ url: urlDraft.trim() }); }
          }}
          placeholder="Pega la URL de una imagen y pulsa Enter"
          className="flex-1 min-w-0 bg-transparent text-sm outline-none placeholder:text-neutral-400"
        />
        <button type="button" onClick={onRemove} className="text-xs text-neutral-400 hover:text-red-500 cursor-pointer shrink-0">Quitar</button>
      </div>
    );
  }

  return (
    <figure className="flex flex-col items-center gap-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={block.url} alt={block.text} className="max-w-full max-h-[480px] rounded-lg border border-secondary-200/40 shadow-sm" />
      <input
        value={block.text}
        onChange={(e) => onChange({ text: e.target.value })}
        placeholder="Escribe un pie de imagen…"
        className="w-full text-center text-sm text-neutral-500 bg-transparent outline-none placeholder:text-secondary-200"
      />
    </figure>
  );
}
