/*
 * Cria (ou atualiza) o acesso de administrador da agência no Supabase.
 * Uso: npm run admin -- theframeadmin123 "Nome"      (usuário + senha)
 *      npm run admin -- pessoa@email.com "Nome"      (e-mail; entra por link ou senha)
 *
 * A senha é pedida aqui no terminal, sem aparecer na tela, e vai direto para o
 * Supabase: não fica salva em arquivo nenhum nem no código.
 */
import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { loginEmail } from "../src/lib/utils";

/** Lê a senha sem mostrar os caracteres digitados. */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    let value = "";
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch: string) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (c === "\u0003") process.exit(1); // Ctrl+C
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) {
    console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY em .env.local.");
    process.exit(1);
  }
  const login = (process.argv[2] || "").trim();
  const name = (process.argv[3] || "Administrador").trim();
  if (!/^[a-z0-9._@+-]{3,}$/i.test(login)) {
    console.error('Uso: npm run admin -- theframeadmin123 "Nome"');
    process.exit(1);
  }
  const email = loginEmail(login);
  const isUsername = !login.includes("@");

  // Conta por usuário precisa de senha; por e-mail ela é opcional (dá para entrar pelo link).
  const password = await askHidden(isUsername ? "Senha do administrador: " : "Senha (Enter para entrar só por link): ");
  if (password || isUsername) {
    if (password.length < 8) {
      console.error("A senha precisa ter pelo menos 8 caracteres.");
      process.exit(1);
    }
    const again = await askHidden("Repita a senha: ");
    if (again !== password) {
      console.error("As senhas não conferem.");
      process.exit(1);
    }
    if (password.length < 12) console.warn("Aviso: senha curta. Para o administrador, use 12 ou mais caracteres.");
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
    const { data, error } = await sb.auth.admin.createUser({ email, email_confirm: true, password: password || undefined, user_metadata: { name } });
    if (error) throw new Error(`criar conta: ${error.message}`);
    id = data.user.id;
    console.log(`Conta criada: ${login}`);
  } else {
    if (password) {
      const { error } = await sb.auth.admin.updateUserById(id, { password });
      if (error) throw new Error(`trocar senha: ${error.message}`);
    }
    console.log(`Conta já existia: ${login}${password ? " (senha atualizada)" : ""}`);
  }

  const { error } = await sb
    .from("profiles")
    .upsert({ id, name, email, role: "agency", client_id: null, title: "Administrador", color: "#0a0a0a" });
  if (error) throw new Error(`perfil: ${error.message}`);
  console.log(isUsername ? `Pronto. Entre com o usuário "${login}" e a senha na aba Entrar.` : "Pronto. Entre pela aba \"Link de acesso\" com esse e-mail.");
}

main().catch((e) => {
  console.error("Falhou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
