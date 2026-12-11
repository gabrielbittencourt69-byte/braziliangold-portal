/*
 * Popula o Supabase com os dados de exemplo (Brazilian Gold e Casa Oliva).
 * Uso: npm run seed   (lê as variáveis de .env.local)
 *
 * - Cria os usuários de exemplo no Supabase Auth com senhas aleatórias e salva as senhas
 *   em supabase/.credenciais-demo.txt (fora do git).
 * - Rodar de novo restaura os posts, produtos etc. de exemplo; não apaga o que foi criado
 *   no portal e não troca a senha de quem já existe.
 */
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { buildSeed } from "../src/lib/seed";
import { MAPPERS, TABLE_KEYS, profileToRow, type Row } from "../src/lib/supabase/mapping";

const CREDENTIALS_FILE = "supabase/.credenciais-demo.txt";

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) {
    console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY em .env.local (veja .env.example).");
    process.exit(1);
  }
  const sb = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const seed = buildSeed();

  // 1. Usuários no Supabase Auth.
  const existing = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (u.email) existing.set(u.email.toLowerCase(), u.id);
    if (data.users.length < 1000) break;
  }
  const idMap = new Map<string, string>();
  const created: { name: string; email: string; password: string; role: string }[] = [];
  for (const u of seed.users) {
    let id = existing.get(u.email.toLowerCase());
    if (!id) {
      const password = randomBytes(12).toString("base64url");
      const { data, error } = await sb.auth.admin.createUser({ email: u.email, password, email_confirm: true, user_metadata: { name: u.name } });
      if (error) throw new Error(`criar ${u.email}: ${error.message}`);
      id = data.user.id;
      created.push({ name: u.name, email: u.email, password, role: u.role === "agency" ? "agência" : "cliente" });
    }
    idMap.set(u.id, id);
  }

  // 2. Troca os ids de exemplo ("u-admin"...) pelos ids reais do Auth em todo o conteúdo.
  let json = JSON.stringify(seed);
  for (const [from, to] of idMap) json = json.replaceAll(`"${from}"`, `"${to}"`);
  const data = JSON.parse(json) as typeof seed;

  // 3. Grava as tabelas na ordem das chaves estrangeiras.
  const upsert = async (table: string, rows: Row[]) => {
    if (!rows.length) return;
    const { error } = await sb.from(table).upsert(rows);
    if (error) throw new Error(`${table}: ${error.message}`);
    console.log(`  ${table}: ${rows.length}`);
  };
  console.log("Gravando dados de exemplo…");
  await upsert("clients", data.clients.map(MAPPERS.clients.toRow));
  await upsert("profiles", data.users.map(profileToRow));
  for (const key of TABLE_KEYS) {
    if (key === "clients") continue;
    const m = MAPPERS[key] as unknown as { table: string; toRow: (x: unknown) => Row };
    await upsert(m.table, (data[key] as unknown[]).map(m.toRow));
  }

  if (created.length) {
    const lines = created.map((c) => `${c.name} (${c.role})\n  e-mail: ${c.email}\n  senha:  ${c.password}\n`);
    writeFileSync(CREDENTIALS_FILE, `Contas de exemplo criadas em ${new Date().toLocaleString("pt-BR")}\n\n${lines.join("\n")}`, "utf8");
    console.log(`\n${created.length} conta(s) criada(s). Senhas salvas em ${CREDENTIALS_FILE}`);
  } else {
    console.log("\nContas de exemplo já existiam; senhas não foram alteradas.");
  }
  console.log("Pronto.");
}

main().catch((e) => {
  console.error("Falhou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
