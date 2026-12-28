import type { Role } from "./types";

/**
 * Matriz de permissões. Toda ação do store verifica a permissão e o escopo
 * do cliente. Em produção, a mesma regra é aplicada no servidor e no banco
 * (Supabase RLS), porque esconder um botão não protege nada.
 */
export type Perm =
  | "clients.all" // ver e alternar entre todos os clientes
  | "post.create"
  | "post.edit" // enviar nova versão, editar legenda, vincular produtos
  | "post.reschedule" // arrastar no calendário
  | "post.approve"
  | "post.comment"
  | "kanban.view"
  | "kanban.move"
  | "frames.manage"
  | "frames.use"
  | "catalog.upload"
  | "catalog.delete.any"
  | "products.manage"
  | "dates.add"
  | "watermark.config"
  | "contracts.manage"
  | "integrations.manage"
  | "reports.download"
  | "requests.create" // pedir arte na aba Pedido
  | "requests.manage" // mudar a situação dos pedidos
  | "access.manage" // criar, bloquear e liberar acessos
  | "ideas.create" // sugerir ideias e guardar referências
  | "tasks.check" // marcar tarefa como feita
  | "ideas.manage"; // levar para a Produção, arquivar, apagar de qualquer um

const ALL: Perm[] = [
  "tasks.check",
  "ideas.create",
  "ideas.manage",
  "access.manage",
  "requests.create",
  "requests.manage",
  "clients.all",
  "post.create",
  "post.edit",
  "post.reschedule",
  "post.approve",
  "post.comment",
  "kanban.view",
  "kanban.move",
  "frames.manage",
  "frames.use",
  "catalog.upload",
  "catalog.delete.any",
  "products.manage",
  "dates.add",
  "watermark.config",
  "contracts.manage",
  "integrations.manage",
  "reports.download",
];

export const ROLE_PERMS: Record<Role, ReadonlySet<Perm>> = {
  agency: new Set(ALL),
  client: new Set<Perm>([
    "post.approve",
    "post.comment",
    "frames.use",
    "catalog.upload",
    "dates.add",
    "watermark.config",
    "reports.download",
    "requests.create",
    "tasks.check",
    "ideas.create",
  ]),
};

export function can(role: Role | undefined, perm: Perm) {
  return !!role && ROLE_PERMS[role].has(perm);
}

export class PermissionError extends Error {
  constructor(perm: string) {
    super(`Sem permissão para esta ação (${perm}).`);
  }
}
