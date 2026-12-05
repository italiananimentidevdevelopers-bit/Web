"use client";

import { useEffect, useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  value: string;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
};

/** Textarea sin bordes que crece con su contenido (como los bloques de Notion). */
export default function AutoTextarea({ value, inputRef, className = "", ...rest }: Props) {
  const local = useRef<HTMLTextAreaElement | null>(null);

  const resize = () => {
    const el = local.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  };

  useLayoutEffect(resize, [value]);

  useEffect(() => {
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  return (
    <textarea
      rows={1}
      ref={(el) => {
        local.current = el;
        inputRef?.(el);
      }}
      value={value}
      className={`block w-full resize-none overflow-hidden bg-transparent outline-none ${className}`}
      {...rest}
    />
  );
}
