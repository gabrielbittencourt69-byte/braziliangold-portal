import { cn } from "@/lib/utils";

/**
 * Logotipo em texto: caixa alta, peso fino e letras bem espaçadas ("BRAZILIAN GOLD 18K").
 * É a marca usada em todo o site, igual à da tela de carregamento.
 * `centered` compensa a sobra do espaçamento depois da última letra.
 */
export function Logotype({ text, centered, className }: { text: string; centered?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-block leading-none font-light tracking-[0.3em] whitespace-nowrap uppercase",
        centered && "pl-[0.3em]",
        className
      )}
    >
      {text}
    </span>
  );
}
