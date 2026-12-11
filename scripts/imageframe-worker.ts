/*
 * Robô do ImageFrame: pega os pedidos da fila no Supabase, gera cada imagem com o Codex CLI
 * (usando a assinatura do ChatGPT de quem está logado no Codex, sem chave de API) e devolve
 * a imagem pronta para o portal. O cliente recebe um aviso quando a imagem chega.
 *
 * Uso: npm run imageframe
 * - Na primeira vez pede o usuário e a senha de uma conta da AGÊNCIA (digitados aqui no terminal).
 *   A sessão fica salva em .imageframe/sessao.json (fora do git) para as próximas vezes.
 * - Precisa do Codex CLI instalado e logado com o ChatGPT (codex login).
 * - Feche com Ctrl+C. Um pedido que estava sendo criado volta para a fila.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { spawn, execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://mrxcqmuhzehjzbuklbws.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_kgxbGx1KEl375xiX4yOnyg_mUke-b--";
const BUCKET = "media";
const STATE_DIR = ".imageframe";
const SESSION_FILE = join(STATE_DIR, "sessao.json");
const POLL_MS = 5_000;
const CODEX_TIMEOUT_MS = 8 * 60_000;

type Row = Record<string, unknown>;
interface Job {
  id: string;
  client_id: string;
  thread_id: string;
  prompt: string;
  size: "1024x1024" | "1024x1536" | "1536x1024";
  parent_id: string | null;
  revision: number;
  base_src: string | null;
  style_src: string | null;
  logo_src: string | null;
}
type Attached = { current: boolean; base: boolean; style: boolean; logo: boolean };

const log = (...a: unknown[]) => console.log(`[${new Date().toLocaleTimeString("pt-BR")}]`, ...a);

// ---------------------------------------------------------------------------
// Sessão da agência (salva em arquivo, renovada automaticamente)
// ---------------------------------------------------------------------------

const fileStorage = {
  getItem: (k: string) => {
    try {
      return (JSON.parse(readFileSync(SESSION_FILE, "utf8")) as Record<string, string>)[k] ?? null;
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string) => {
    mkdirSync(STATE_DIR, { recursive: true });
    let all: Record<string, string> = {};
    try {
      all = JSON.parse(readFileSync(SESSION_FILE, "utf8"));
    } catch {}
    all[k] = v;
    writeFileSync(SESSION_FILE, JSON.stringify(all), { mode: 0o600 });
  },
  removeItem: (k: string) => {
    try {
      const all = JSON.parse(readFileSync(SESSION_FILE, "utf8"));
      delete all[k];
      writeFileSync(SESSION_FILE, JSON.stringify(all), { mode: 0o600 });
    } catch {}
  },
};

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      // Não mostra a senha enquanto é digitada.
      (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
        if (s.includes(question)) process.stdout.write(s);
        else if (s === "\r\n" || s === "\n") process.stdout.write(s);
        else process.stdout.write("*");
      };
    }
    rl.question(question, (a) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(a.trim());
    });
  });
}

async function signIn(sb: SupabaseClient) {
  const { data } = await sb.auth.getUser();
  let user = data.user;
  while (!user) {
    console.log("\nEntre com uma conta da AGÊNCIA no The Frame (só na primeira vez).");
    const name = (await ask("Usuário ou e-mail: ")).toLowerCase();
    const password = await ask("Senha: ", true);
    const email = name.includes("@") ? name : `${name}@theframe.invalid`;
    const r = await sb.auth.signInWithPassword({ email, password });
    if (r.error || !r.data.user) console.log("Usuário ou senha incorretos. Tente de novo.");
    user = r.data.user;
  }
  const { data: profile } = await sb.from("profiles").select("name, role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "agency") {
    await sb.auth.signOut();
    throw new Error("Esta conta não é da agência. Rode de novo e entre com uma conta da agência.");
  }
  return String(profile.name ?? user.email);
}

// ---------------------------------------------------------------------------
// Codex
// ---------------------------------------------------------------------------

function codexEntry() {
  const roots: string[] = [];
  if (process.env.APPDATA) roots.push(join(process.env.APPDATA, "npm", "node_modules"));
  for (const cmd of ["npm root -g", "npm root --location=global"]) {
    try {
      roots.push(execSync(cmd, { encoding: "utf8", env: { ...process.env, npm_config_prefix: "" } }).trim());
    } catch {}
  }
  roots.push("/usr/local/lib/node_modules", "/opt/homebrew/lib/node_modules");
  const js = roots.map((r) => join(r, "@openai", "codex", "bin", "codex.js")).find((p) => existsSync(p));
  if (!js) throw new Error("Codex CLI não encontrado. Instale com: npm install -g @openai/codex");
  return js;
}

function runCodex(entry: string, args: string[], stdin: string): Promise<{ code: number; out: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [entry, ...args], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    const timer = setTimeout(() => {
      p.kill();
      reject(new Error("O Codex demorou demais para responder."));
    }, CODEX_TIMEOUT_MS);
    p.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    p.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, out });
    });
    p.stdin.end(stdin);
  });
}

const ORIENTATION: Record<Job["size"], string> = {
  "1024x1536": "vertical (retrato, proporção 2:3, para feed e stories)",
  "1024x1024": "quadrada (proporção 1:1)",
  "1536x1024": "horizontal (paisagem, proporção 3:2)",
};

function buildPrompt(job: Job, brand: Row, chain: Job[], at: Attached) {
  const lines = [
    "Use a sua ferramenta de geração de imagens para criar UMA imagem.",
    "Ao terminar, salve a imagem final em PNG com o nome resultado.png nesta pasta de trabalho. Não crie nenhum outro arquivo.",
    "Responda apenas com OK.",
    "",
    `Marca: ${brand.name}${brand.segment ? ` (${brand.segment})` : ""}. Cores da marca: ${brand.brand_color}${brand.accent_color ? ` e ${brand.accent_color}` : ""}.`,
    `Formato: imagem ${ORIENTATION[job.size]}, para o Instagram da marca.`,
    at.style
      ? "Estilo: siga a referência de estilo anexada (estilo.png)."
      : "Estilo: fotografia publicitária profissional.",
    at.logo
      ? "Não escreva textos nem marcas d'água que não foram pedidos; o único logotipo permitido é o anexado (logo.png)."
      : "Não escreva textos, logotipos nem marcas d'água que não foram pedidos.",
    "",
  ];
  if (job.revision > 0 && at.current) {
    lines.push(
      "Esta é uma REVISÃO. A imagem anexada atual.png é a versão atual.",
      `Pedido original: ${chain[0]?.prompt ?? ""}`,
      ...chain.slice(1).map((c, i) => `Ajuste ${i + 1} já feito: ${c.prompt}`),
      "",
      `Novo ajuste pedido pelo cliente: ${job.prompt}`,
      "Mantenha tudo o que não foi pedido para mudar (produto, enquadramento, cores, estilo)."
    );
  } else {
    lines.push(`Pedido do cliente: ${job.prompt}`);
  }
  if (at.base) lines.push("", "PRODUTO (base.png): foto enviada pelo cliente. Use como base e preserve fielmente o produto (formato, cor, pedras e detalhes).");
  if (at.style)
    lines.push(
      "",
      "REFERÊNCIA DE ESTILO (estilo.png): reproduza o estilo desta imagem (iluminação, paleta de cores, tratamento, clima e tipo de composição).",
      "Não copie os objetos, pessoas ou marcas que aparecem nela; use só o estilo."
    );
  if (at.logo)
    lines.push(
      "",
      "LOGO (logo.png): aplique este logo na imagem exatamente como ele é (mesmo desenho, letras e cores, sem redesenhar),",
      "pequeno e discreto, num canto com fundo limpo, legível e sem cobrir o produto."
    );
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Fila
// ---------------------------------------------------------------------------

async function download(sb: SupabaseClient, ref: string, to: string) {
  const path = ref.replace(/^sb:/, "");
  const { data, error } = await sb.storage.from(BUCKET).download(path);
  if (error || !data) throw new Error(`Não foi possível baixar ${path}.`);
  writeFileSync(to, Buffer.from(await data.arrayBuffer()));
}

function newestPng(dir: string, after: number, exclude: Set<string>) {
  if (!existsSync(dir)) return undefined;
  const found: { path: string; at: number }[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (/\.(png|jpe?g|webp)$/i.test(name) && st.mtimeMs >= after && !exclude.has(p)) found.push({ path: p, at: st.mtimeMs });
    }
  };
  walk(dir);
  return found.sort((a, b) => b.at - a.at)[0]?.path;
}

async function process1(sb: SupabaseClient, entry: string, job: Job) {
  const work = mkdtempSync(join(tmpdir(), "imageframe-"));
  try {
    const { data: brand } = await sb.from("clients").select("name, segment, brand_color, accent_color").eq("id", job.client_id).single();
    // Cadeia de revisões: original -> revisão 1 -> ...
    const chain: Job[] = [];
    let cur = job.parent_id;
    while (cur) {
      const { data } = await sb.from("creations").select("*").eq("id", cur).single();
      if (!data) break;
      chain.unshift(data as Job);
      cur = (data as Job).parent_id;
    }
    const images: string[] = [];
    const parent = chain[chain.length - 1] as (Job & { src?: string }) | undefined;
    if (parent?.src) {
      const p = join(work, "atual.png");
      await download(sb, parent.src, p);
      images.push(p);
    }
    for (const [ref, name] of [
      [job.base_src, "base.png"],
      [job.style_src, "estilo.png"],
      [job.logo_src, "logo.png"],
    ] as const) {
      if (!ref) continue;
      const p = join(work, name);
      await download(sb, ref, p);
      images.push(p);
    }

    const prompt = buildPrompt(job, brand ?? {}, chain, { current: !!parent?.src, base: !!job.base_src, style: !!job.style_src, logo: !!job.logo_src });
    const started = Date.now();
    const args = ["exec", "--skip-git-repo-check", "--ephemeral", "-s", "workspace-write", "-C", work, "--color", "never"];
    for (const img of images) args.push("-i", img);
    args.push("-");
    const r = await runCodex(entry, args, prompt);

    const exclude = new Set(images);
    const result =
      (existsSync(join(work, "resultado.png")) && join(work, "resultado.png")) ||
      newestPng(work, started, exclude) ||
      newestPng(join(homedir(), ".codex", "generated_images"), started, exclude);
    if (!result) {
      const tail = r.out.split("\n").filter(Boolean).slice(-6).join(" | ");
      if (/usage limit|rate limit|limite/i.test(r.out)) throw new Error("Limite de uso do Codex atingido. A fila volta quando o limite renovar.");
      if (/policy|safety|moderation/i.test(r.out)) throw new Error("O pedido foi recusado pela política de conteúdo da OpenAI.");
      throw new Error(`O Codex não devolveu imagem. ${tail}`.slice(0, 500));
    }

    const ext = result.toLowerCase().endsWith(".jpg") || result.toLowerCase().endsWith(".jpeg") ? "jpg" : result.toLowerCase().endsWith(".webp") ? "webp" : "png";
    const path = `${job.client_id}/${randomUUID().replace(/-/g, "")}.${ext}`;
    const up = await sb.storage.from(BUCKET).upload(path, readFileSync(result), { contentType: `image/${ext === "jpg" ? "jpeg" : ext}`, upsert: false });
    if (up.error) throw new Error(`Falha ao enviar a imagem: ${up.error.message}`);
    const done = await sb.from("creations").update({ status: "pronta", src: `sb:${path}`, error: null, finished_at: new Date().toISOString() }).eq("id", job.id);
    if (done.error) throw new Error(done.error.message);
    log(`Pronta em ${Math.round((Date.now() - started) / 1000)}s.`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  console.log("ImageFrame · robô de imagens do The Frame");
  const entry = codexEntry();
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storage: fileStorage, persistSession: true, autoRefreshToken: true } });
  const who = await signIn(sb);
  log(`Conectado como ${who}. Aguardando pedidos (Ctrl+C para sair).`);

  // Pedidos que ficaram "criando" de uma execução anterior voltam para a fila.
  await sb.from("creations").update({ status: "fila", started_at: null }).eq("status", "gerando");

  let current: string | null = null;
  const stop = async () => {
    if (current) await sb.from("creations").update({ status: "fila", started_at: null }).eq("id", current);
    log("Robô fechado.");
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  let idleLogged = false;
  for (;;) {
    const { data: next, error } = await sb.from("creations").select("*").eq("status", "fila").order("created_at").limit(1);
    if (error) {
      log("Erro ao ler a fila:", error.message);
      await new Promise((r) => setTimeout(r, POLL_MS * 3));
      continue;
    }
    const job = next?.[0] as Job | undefined;
    if (!job) {
      if (!idleLogged) log("Fila vazia.");
      idleLogged = true;
      await new Promise((r) => setTimeout(r, POLL_MS));
      continue;
    }
    idleLogged = false;
    // Reserva o pedido (se outro robô pegou antes, segue para o próximo).
    const { data: claimed } = await sb
      .from("creations")
      .update({ status: "gerando", started_at: new Date().toISOString() })
      .eq("id", job.id)
      .eq("status", "fila")
      .select("id");
    if (!claimed?.length) continue;
    current = job.id;
    log(`${job.revision > 0 ? `Revisão ${job.revision}` : "Novo pedido"} (${job.client_id}): ${job.prompt.slice(0, 90)}`);
    try {
      await process1(sb, entry, job);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      log("Falhou:", msg);
      const limit = /Limite de uso/.test(msg);
      await sb
        .from("creations")
        .update(limit ? { status: "fila", started_at: null } : { status: "erro", error: msg.slice(0, 500), finished_at: new Date().toISOString() })
        .eq("id", job.id);
      if (limit) {
        log("Pausando 15 minutos por causa do limite de uso.");
        await new Promise((r) => setTimeout(r, 15 * 60_000));
      }
    }
    current = null;
  }
}

main().catch((e) => {
  console.error("\n" + (e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
