export { cn } from "cn"

/**
 * Caminho interno seguro para onde levar a pessoa depois do login.
 * Aceita só "/algo" deste site: recusa "//site.com", "/\site.com" (o navegador trata
 * a barra invertida como "//") e qualquer espaço ou caractere de controle.
 */
/**
 * Domínio interno das contas por nome de usuário (ex.: o administrador).
 * ".invalid" é reservado: nunca existe na internet, então nenhum e-mail sai para ele.
 */
export const USERNAME_DOMAIN = "theframe.invalid"

/** "theframeadmin123" vira "theframeadmin123@theframe.invalid"; e-mails passam como estão. */
export function loginEmail(input: string) {
  const v = input.trim().toLowerCase()
  return v.includes("@") ? v : `${v}@${USERNAME_DOMAIN}`
}

export function safeNext(next: string | null | undefined, fallback = "/inicio") {
  return next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : fallback
}
