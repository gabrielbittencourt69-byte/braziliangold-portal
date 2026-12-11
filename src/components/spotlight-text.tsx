"use client";

import { useEffect, useRef } from "react";

const ROWS = 5;
const REPEAT = 18;

/**
 * Bloco de texto apagado que acende sob o mouse, como uma lanterna: a frase se repete
 * em letras menores até preencher todo o bloco (ROWS linhas, justificado) e uma luz
 * suave segue o cursor com um pequeno atraso, revelando o texto por onde passa.
 * Em telas de toque (sem hover) o texto aparece aceso, sem efeito.
 */
export function SpotlightText({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = ref.current;
    // Sem checar o tipo de tela só na montagem: se a página abriu em modo toque e depois
    // passou a ter mouse, a luz precisa funcionar. Cada evento é filtrado pelo tipo de ponteiro.
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Posição/raio atuais (desenhados) e alvos (para onde a luz está indo).
    let x = 0, y = 0, r = 0;
    let tx = 0, ty = 0, tr = 0;
    let raf = 0;

    const paint = () => {
      el.style.setProperty("--sx", `${x}px`);
      el.style.setProperty("--sy", `${y}px`);
      el.style.setProperty("--sr", `${r}px`);
    };
    const tick = () => {
      const still = reduced.matches;
      const k = still ? 1 : 0.14;
      x += (tx - x) * k;
      y += (ty - y) * k;
      r += (tr - r) * (still ? 1 : 0.1);
      paint();
      const settled = Math.abs(tx - x) < 0.3 && Math.abs(ty - y) < 0.3 && Math.abs(tr - r) < 0.3;
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const run = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const radius = () => parseFloat(getComputedStyle(el).fontSize) * 2.4;
    const at = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      tx = e.clientX - b.left;
      ty = e.clientY - b.top;
    };
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      at(e);
      // Entra já no ponto do mouse, só o raio cresce: evita a luz "voando" de um canto.
      if (r < 1) { x = tx; y = ty; }
      tr = radius();
      run();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      // Primeiro movimento sem "enter" (ex.: página carregou com o mouse já em cima).
      if (r < 1 && tr === 0) { at(e); x = tx; y = ty; }
      at(e);
      tr = radius();
      run();
    };
    const onLeave = () => { tr = 0; run(); };

    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  // A frase repetida várias vezes; o bloco corta no fim da última linha visível.
  const phrase = lines.join(" ");
  // O separador muda o comprimento de cada volta, então as linhas quebram em pontos diferentes da frase.
  const text = Array.from({ length: REPEAT }, () => phrase).join(" — ");
  const box = "block overflow-hidden text-justify";
  const height = { height: `${ROWS * 1.04}em` };

  return (
    <h1
      ref={ref}
      aria-label={phrase}
      className="relative block cursor-default text-[clamp(26px,5.4vw,80px)] leading-[1.04] font-medium tracking-[-0.05em] uppercase select-none"
    >
      {/* Texto apagado (só em telas com mouse; no toque fica aceso). */}
      <span aria-hidden className={`${box} text-label [@media(hover:hover)]:text-label/[0.045]`} style={height}>
        {text}
      </span>
      {/* Mesmo texto aceso, recortado por um círculo suave que segue o mouse. */}
      <span
        aria-hidden
        className={`${box} pointer-events-none absolute inset-0 hidden text-label [@media(hover:hover)]:block`}
        style={{
          ...height,
          WebkitMaskImage: "radial-gradient(circle var(--sr, 0px) at var(--sx, 0px) var(--sy, 0px), #000 0%, rgb(0 0 0 / 0.55) 40%, transparent 100%)",
          maskImage: "radial-gradient(circle var(--sr, 0px) at var(--sx, 0px) var(--sy, 0px), #000 0%, rgb(0 0 0 / 0.55) 40%, transparent 100%)",
        }}
      >
        {text}
      </span>
    </h1>
  );
}
