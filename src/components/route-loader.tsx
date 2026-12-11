"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import type { Client } from "@/lib/types";
import { Logotype } from "@/components/logotype";

/** Duração da tela de carregamento. */
const DURATION = 2000;
const ENTRY_KEY = "portal:entrada";

/** Chame logo antes de levar a pessoa do login para dentro do portal. */
export function markEntry() {
  try {
    sessionStorage.setItem(ENTRY_KEY, "1");
  } catch {
    // Navegação privada sem storage: entra sem a tela de carregamento.
  }
}

function takeEntry() {
  if (typeof window === "undefined") return false;
  try {
    const on = sessionStorage.getItem(ENTRY_KEY) === "1";
    sessionStorage.removeItem(ENTRY_KEY);
    return on;
  } catch {
    return false;
  }
}

/**
 * Tela de carregamento com o nome da marca em caixa alta, mostrada só na entrada,
 * logo depois do login (troca de aba e recarregar a página não mostram).
 * Texto escuro no modo claro e branco no modo escuro (segue a cor do tema).
 */
export function EntryLoader({ client }: { client: Client }) {
  const [visible, setVisible] = useState(takeEntry);

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setVisible(false), DURATION);
    return () => clearTimeout(t);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="entrada"
          role="status"
          aria-live="polite"
          aria-label="Carregando"
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-canvas"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] } }}
        >
          <motion.div
            className="inline-flex flex-col items-stretch gap-4"
            initial={{ opacity: 0, y: 4, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* O espaçamento entre letras deixa uma sobra à direita; o recuo igual à esquerda recentra o texto. */}
            <Logotype text={client.logoText || client.name} centered className="text-center text-[12px] text-label sm:text-[13px]" />
            {/* Barra com a mesma largura do texto. */}
            <div className="h-px w-full overflow-hidden bg-hairline">
              <motion.div
                className="h-full origin-left bg-label"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: DURATION / 1000, ease: [0.65, 0, 0.35, 1] }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
