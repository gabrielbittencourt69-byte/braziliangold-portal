export { cn } from "cn"

/**
 * Caminho interno seguro para onde levar a pessoa depois do login.
 * Aceita só "/algo" deste site: recusa "//site.com", "/\site.com" (o navegador trata
 * a barra invertida como "//") e qualquer espaço ou caractere de controle.
 */
export function safeNext(next: string | null | undefined, fallback = "/inicio") {
  return next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : fallback
}
