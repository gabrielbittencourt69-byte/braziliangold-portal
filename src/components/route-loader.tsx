"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import type { Client } from "@/lib/types";

/** Duração da tela de carregamento. */
const DURATION = 2000;
const ENTRY_KEY = "portal:entrada";
const ease = [0.16, 1, 0.3, 1] as const;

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
 * Tela de carregamento mostrada só na entrada, logo depois do login (troca de aba e
 * recarregar a página não mostram). Cada lado tem a sua:
 * - cliente: fundo na cor da marca, o nome da empresa surgindo letra a letra e a barra
 *   na cor de destaque da marca;
 * - agência: "THE FRAME." com os nomes dos clientes passando embaixo.
 */
export function EntryLoader({ client, agency, clients }: { client: Client; agency: boolean; clients: Client[] }) {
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
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center"
          style={agency ? undefined : { background: client.brandColor }}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] } }}
        >
          {agency ? <AgencyLoader clients={clients} /> : <ClientLoader client={client} />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Barra fina que enche durante o carregamento. */
function Bar({ track, fill }: { track: string; fill: string }) {
  return (
    <div className="h-px w-full overflow-hidden" style={{ background: track }}>
      <motion.div
        className="h-full origin-left"
        style={{ background: fill }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: DURATION / 1000, ease: [0.65, 0, 0.35, 1] }}
      />
    </div>
  );
}

function ClientLoader({ client }: { client: Client }) {
  const name = (client.logoText || client.name).toUpperCase();
  const accent = client.accentColor ?? "#ffffff";
  const letters = Array.from(name);
  return (
    <div className="inline-flex flex-col items-stretch gap-4 px-6">
      {/* Nome da empresa surgindo letra a letra. O recuo à esquerda compensa a sobra do espaçamento. */}
      <span aria-label={name} className="block pl-[0.3em] text-center text-[12px] leading-none font-light tracking-[0.3em] whitespace-nowrap text-white sm:text-[13px]">
        {letters.map((ch, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="inline-block"
            initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.5, ease, delay: 0.08 + i * (0.7 / Math.max(letters.length, 1)) }}
          >
            {ch === " " ? " " : ch}
          </motion.span>
        ))}
      </span>
      <Bar track="rgb(255 255 255 / 0.18)" fill={accent} />
      {client.segment && (
        <motion.span
          className="text-center font-mono text-[10px] tracking-[0.18em] uppercase"
          style={{ color: accent }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.85 }}
          transition={{ duration: 0.6, delay: 0.7 }}
        >
          {client.segment}
        </motion.span>
      )}
    </div>
  );
}

function AgencyLoader({ clients }: { clients: Client[] }) {
  const names = clients.map((c) => c.name.toUpperCase());
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-canvas">
      <div className="inline-flex flex-col items-stretch gap-4 px-6">
        <motion.span
          className="relative block text-center text-[28px] leading-none font-semibold tracking-[-0.035em] text-label sm:text-[34px]"
          initial={{ opacity: 0, y: 6, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.7, ease }}
        >
          THE FRAME.
        </motion.span>
        <Bar track="var(--hairline)" fill="var(--label)" />
        {/* Clientes da agência aparecendo um a um, cada um na cor da própria marca. */}
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
          {names.map((n, i) => (
            <motion.span
              key={n}
              className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-label-2"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease, delay: 0.35 + i * 0.18 }}
            >
              <span className="size-1.5 rounded-full" style={{ background: clients[i].brandColor }} />
              {n}
            </motion.span>
          ))}
        </div>
      </div>
    </div>
  );
}
