/*
 * Gera o SQL que cadastra os clientes (marca, cores, logo) no Supabase.
 * Uso: npx tsx scripts/clients-sql.ts > clientes.sql   e rode no SQL Editor.
 * Não cria contas nem conteúdo de exemplo.
 */
import { buildSeed } from "../src/lib/seed";
import { MAPPERS } from "../src/lib/supabase/mapping";

const lit = (v: unknown) =>
  v === null || v === undefined ? "null" : typeof v === "object" ? `'${JSON.stringify(v).replaceAll("'", "''")}'::jsonb` : `'${String(v).replaceAll("'", "''")}'`;

for (const c of buildSeed().clients) {
  const row = MAPPERS.clients.toRow(c);
  const cols = Object.keys(row);
  console.log(
    `insert into public.clients (${cols.join(", ")}) values (${cols.map((k) => lit(row[k])).join(", ")})\n` +
      `on conflict (id) do update set ${cols.filter((k) => k !== "id").map((k) => `${k} = excluded.${k}`).join(", ")};`
  );
}
