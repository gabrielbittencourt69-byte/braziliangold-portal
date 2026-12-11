/*
 * Cria (ou confirma) um acesso de administrador da agência no Supabase.
 * Uso: npm run admin -- email@dominio.com "Nome da pessoa"
 *
 * A conta é criada sem senha: a pessoa entra pela aba "Link de acesso" do login,
 * recebendo o link no próprio e-mail. Rodar de novo não muda nada se já existir.
 */
import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) {
    console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY em .env.local.");
    process.exit(1);
  }
  const email = (process.argv[2] || "").trim().toLowerCase();
  const name = (process.argv[3] || "Administrador").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Uso: npm run admin -- email@dominio.com "Nome"');
    process.exit(1);
  }

  const sb = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  let id: string | undefined;
  for (let page = 1; !id; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    id = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (data.users.length < 1000) break;
  }
  if (!id) {
    const { data, error } = await sb.auth.admin.createUser({ email, email_confirm: true, user_metadata: { name } });
    if (error) throw new Error(`criar conta: ${error.message}`);
    id = data.user.id;
    console.log(`Conta criada: ${email}`);
  } else {
    console.log(`Conta já existia: ${email}`);
  }

  const { error } = await sb
    .from("profiles")
    .upsert({ id, name, email, role: "agency", client_id: null, title: "Administrador", color: "#0a0a0a" });
  if (error) throw new Error(`perfil: ${error.message}`);
  console.log("Acesso de administrador pronto. Entre pela aba \"Link de acesso\" do login com esse e-mail.");
}

main().catch((e) => {
  console.error("Falhou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
