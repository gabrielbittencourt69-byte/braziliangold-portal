import type { SupabaseClient } from "@supabase/supabase-js";
import type { Db, Role } from "../types";
import { MAPPERS, TABLE_KEYS, profileFromRow, type Row, type TableKey } from "./mapping";
import { materialize, signAll } from "./media";

export const REMOTE_DB_VERSION = -1;

export function emptyDb(): Db {
  return {
    version: REMOTE_DB_VERSION,
    users: [],
    clients: [],
    posts: [],
    campaigns: [],
    specialDates: [],
    catalog: [],
    products: [],
    frames: [],
    notifications: [],
    magicLinks: [],
    notices: [],
    requests: [],
    ideas: [],
    creations: [],
    tasks: [],
  };
}

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

/** Carrega tudo o que o usuário logado pode ver (o RLS filtra no servidor). */
export async function fetchAll(sb: SupabaseClient): Promise<Db> {
  const db = emptyDb();
  const [profiles, ...rest] = await Promise.all([
    sb.from("profiles").select("*"),
    ...TABLE_KEYS.map((k) => {
      const q = sb.from(MAPPERS[k].table).select("*");
      return k === "notifications" ? q.order("created_at", { ascending: false }).limit(300) : q;
    }),
  ]);
  db.users = check<Row[]>(profiles, "perfis").map(profileFromRow);
  TABLE_KEYS.forEach((k, i) => {
    const rows = check<Row[]>(rest[i], MAPPERS[k].table);
    (db[k] as unknown[]) = rows.map((r) => MAPPERS[k].fromRow(r));
  });
  db.posts.sort((a, b) => a.date.localeCompare(b.date));
  db.catalog.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  db.requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  db.ideas.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  db.creations.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  db.tasks.sort((a, b) => a.recordFrom.localeCompare(b.recordFrom) || (a.publish ?? "").localeCompare(b.publish ?? ""));
  await signAll(sb, db);
  return db;
}

/** Tabelas em que o cliente escreve direto (o resto passa pelas funções do banco). */
const CLIENT_WRITABLE = new Set<TableKey>(["catalog", "specialDates", "requests", "ideas", "creations"]);

/**
 * Envia ao Supabase a diferença entre dois estados do Db.
 * As ações sempre trocam a referência dos itens alterados, então a comparação é por referência.
 */
export async function pushDiff(sb: SupabaseClient, prev: Db, next: Db, role: Role, skip: ReadonlySet<TableKey> = new Set()) {
  const deletes = new Map<TableKey, string[]>();

  for (const key of TABLE_KEYS) {
    if (skip.has(key)) continue;
    if (role === "client" && !CLIENT_WRITABLE.has(key)) continue;
    const before = new Map((prev[key] as { id: string }[]).map((x) => [x.id, x]));
    const after = new Map((next[key] as { id: string }[]).map((x) => [x.id, x]));
    const inserts: { id: string }[] = [];
    const updates: { id: string }[] = [];
    for (const [id, item] of after) {
      const old = before.get(id);
      if (!old) inserts.push(item);
      else if (old !== item) updates.push(item);
    }
    // Notificações: só criação. Leitura usa mark_read e a lista local é cortada em 300.
    if (key === "notifications") updates.length = 0;
    else deletes.set(key, [...before.keys()].filter((id) => !after.has(id)));

    const m = MAPPERS[key] as unknown as { table: string; toRow: (x: unknown) => Row };
    const toRows = (items: { id: string }[]) =>
      Promise.all(items.map(async (it) => m.toRow(await materialize(sb, it, (it as { clientId?: string | null }).clientId ?? "geral"))));

    if (inserts.length) check(await sb.from(m.table).insert(await toRows(inserts)), `salvar ${m.table}`);
    if (updates.length) check(await sb.from(m.table).upsert(await toRows(updates)), `atualizar ${m.table}`);
  }

  // Exclusões na ordem inversa das chaves estrangeiras.
  for (const key of [...TABLE_KEYS].reverse()) {
    const ids = deletes.get(key);
    if (ids?.length) check(await sb.from(MAPPERS[key].table).delete().in("id", ids), `apagar ${MAPPERS[key].table}`);
  }
}
