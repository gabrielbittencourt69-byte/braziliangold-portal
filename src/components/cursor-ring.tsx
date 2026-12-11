"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useState } from "react";

const INTERACTIVE = 'a, button, [role="button"], [role="tab"], [role="menuitem"], label, select, summary, [data-cursor="grow"]';
const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), textarea, [contenteditable="true"]';

type Mode = "hidden" | "idle" | "hover" | "text";

/**
 * Ponteiro em círculo vazado que segue o mouse (só em mouse/trackpad; toque fica como está).
 * Cresce sobre links e botões; em campos de texto some e volta o cursor de texto normal.
 */
export function CursorRing() {
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<Mode>("hidden");
  const [down, setDown] = useState(false);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 900, damping: 60, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 900, damping: 60, mass: 0.4 });

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const html = document.documentElement;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
      const t = e.target instanceof Element ? e.target : null;
      setMode(t?.closest(TEXT) ? "text" : t?.closest(INTERACTIVE) ? "hover" : "idle");
    };
    const onLeave = () => setMode("hidden");
    const onDown = () => setDown(true);
    const onUp = () => setDown(false);

    const apply = () => {
      setEnabled(fine.matches);
      html.classList.toggle("ring-cursor", fine.matches);
    };
    apply();
    fine.addEventListener("change", apply);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    document.addEventListener("pointerleave", onLeave);
    return () => {
      fine.removeEventListener("change", apply);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerleave", onLeave);
      html.classList.remove("ring-cursor");
    };
  }, [x, y]);

  if (!enabled) return null;

  const size = mode === "hover" ? 38 : 16;
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-[100] rounded-full border border-white mix-blend-difference will-change-transform"
      style={{ x: sx, y: sy, translateX: "-50%", translateY: "-50%" }}
      animate={{
        width: size,
        height: size,
        opacity: mode === "hidden" || mode === "text" ? 0 : 1,
        scale: down ? 0.8 : 1,
        backgroundColor: mode === "hover" ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0)",
      }}
      transition={{ type: "spring", stiffness: 500, damping: 35, opacity: { duration: 0.15 } }}
    />
  );
}
