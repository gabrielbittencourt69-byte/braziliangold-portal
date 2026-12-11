"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Media } from "./kit";
import type { MediaSrc, Pin } from "@/lib/types";

export interface ShownPin extends Pin {
  n: number;
  resolved?: boolean;
  text?: string;
}

/** Visualizador da arte com marcadores de comentário. Em modo de marcação, um toque cria um ponto. */
export function PinViewer({
  images,
  pins = [],
  picking,
  draft,
  onPick,
  slide,
  setSlide,
  tall,
  className,
}: {
  images: MediaSrc[];
  pins?: ShownPin[];
  picking?: boolean;
  draft?: Pin | null;
  onPick?: (p: Pin) => void;
  slide: number;
  setSlide: (n: number) => void;
  tall?: boolean;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const n = images.length;
  const visible = pins.filter((p) => p.slide === slide);

  const pick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!picking || !onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    onPick({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, slide });
  };

  return (
    <div className={cn("relative", className)}>
      <div
        onClick={pick}
        className={cn(
          "relative mx-auto overflow-hidden rounded-[4px] bg-black",
          tall ? "aspect-[9/16] max-h-[78dvh]" : "aspect-[4/5]",
          picking && "cursor-crosshair ring-2 ring-brand"
        )}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div key={slide} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <Media src={images[slide]} className="size-full object-cover" alt={`Imagem ${slide + 1} de ${n}`} />
          </motion.div>
        </AnimatePresence>

        {visible.map((p) => (
          <button
            key={p.n}
            type="button"
            onClick={(e) => e.stopPropagation()}
            onMouseEnter={() => setHover(p.n)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(p.n)}
            onBlur={() => setHover(null)}
            className={cn(
              "absolute z-10 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-[12px] font-semibold text-white shadow-lg",
              p.resolved ? "bg-[#8e8e93]" : "bg-danger"
            )}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            aria-label={`Comentário ${p.n}${p.text ? `: ${p.text}` : ""}`}
          >
            {p.n}
            {hover === p.n && p.text && (
              <span className="absolute top-full left-1/2 mt-2 w-56 -translate-x-1/2 rounded-[4px] bg-black/85 px-3 py-2 text-left text-[13px] font-normal text-white backdrop-blur">
                {p.text}
              </span>
            )}
          </button>
        ))}

        {draft && draft.slide === slide && (
          <motion.span
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="pointer-events-none absolute z-10 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow-lg"
            style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
          />
        )}

        {n > 1 && (
          <>
            {slide > 0 && (
              <button
                type="button"
                aria-label="Imagem anterior"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlide(slide - 1);
                }}
                className="absolute top-1/2 left-2.5 z-20 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black shadow"
              >
                <ChevronLeft className="size-4" />
              </button>
            )}
            {slide < n - 1 && (
              <button
                type="button"
                aria-label="Próxima imagem"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlide(slide + 1);
                }}
                className="absolute top-1/2 right-2.5 z-20 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black shadow"
              >
                <ChevronRight className="size-4" />
              </button>
            )}
            <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center gap-1.5">
              {images.map((_, k) => (
                <span key={k} className={cn("size-1.5 rounded-full transition-colors", k === slide ? "bg-white" : "bg-white/45")} />
              ))}
            </div>
          </>
        )}
      </div>
      {picking && <p className="mt-2 text-center text-[13px] text-brand">Toque no ponto da imagem que precisa de ajuste.</p>}
    </div>
  );
}
