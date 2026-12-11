"use client";

import { useEffect, useRef, useState } from "react";

const INTERACTIVE = 'a, button, [role="button"], [role="tab"], [role="menuitem"], label, select, summary, [data-cursor="grow"]';
const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), textarea, [contenteditable="true"]';

/**
 * Ponteiro em círculo vazado (só em mouse/trackpad; toque fica como está).
 * Desenhado para não atrasar nada:
 * - a posição é escrita direto no transform a cada movimento, sem mola e sem React;
 * - crescer, apertar e sumir são classes CSS (só transform/opacity, que a placa de vídeo faz);
 * - sem mix-blend: borda branca com contorno escuro aparece em fundo claro e escuro.
 */
export function CursorRing() {
  const [enabled, setEnabled] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const html = document.documentElement;
    let mode = "";
    let last: EventTarget | null = null;

    const setMode = (m: string) => {
      if (m === mode || !ref.current) return;
      mode = m;
      ref.current.dataset.mode = m;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !ref.current) return;
      ref.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      // Só reavalia o alvo quando o mouse entra em outro elemento.
      if (e.target !== last) {
        last = e.target;
        const t = e.target instanceof Element ? e.target : null;
        setMode(t?.closest(TEXT) ? "text" : t?.closest(INTERACTIVE) ? "hover" : "idle");
      } else if (mode === "hidden") setMode("idle");
    };
    const onLeave = () => {
      last = null;
      setMode("hidden");
    };
    const onDown = () => ref.current?.setAttribute("data-down", "");
    const onUp = () => ref.current?.removeAttribute("data-down");

    const apply = () => {
      setEnabled(fine.matches);
      html.classList.toggle("ring-cursor", fine.matches);
    };
    apply();
    fine.addEventListener("change", apply);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      fine.removeEventListener("change", apply);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      html.classList.remove("ring-cursor");
    };
  }, []);

  if (!enabled) return null;
  return (
    <div ref={ref} aria-hidden data-mode="hidden" className="cursor-ring">
      <span />
    </div>
  );
}
