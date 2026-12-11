import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { loginEmail } from "@/lib/utils";

/*
 * Gerenciamento de acessos (só agência). Roda no servidor com a chave secreta do
 * Supabase, que nunca vai para o navegador. Cada pedido traz o token de quem está
 * logado; ele é conferido e só perfis da agência passam.
 */

/** Usuário de login: minúsculas, números, ponto, hífen e _, sem espaço. */
const USERNAME = /^[a-z0-9._-]{3,32}$/;

function checkPassword(p: string) {
  if (p.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (p.length > 72) return "Senha longa demais (máximo 72).";
  return null;
}
const COLORS = ["#9a7432", "#5e7a3a", "#af52de", "#ff9500", "#0071e3", "#b5655c", "#1f6b4f"];
/** "Bloqueado" = banido no Supabase Auth por ~100 anos (reversível). */
const BLOCK = "876000h";

type Fail = { error: string; status: number };

function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) return null;
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function requireAgency(req: Request): Promise<{ sb: SupabaseClient; uid: string } | Fail> {
  const sb = adminClient();
  if (!sb) return { error: "Supabase não configurado no servidor.", status: 503 };
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { error: "Faça login de novo.", status: 401 };
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return { error: "Faça login de novo.", status: 401 };
  const { data: profile } = await sb.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  if (profile?.role !== "agency") return { error: "Só a agência pode gerenciar acessos.", status: 403 };
  return { sb, uid: data.user.id };
}

const fail = (f: Fail) => Response.json({ error: f.error }, { status: f.status });

export async function GET(req: Request) {
  const auth = await requireAgency(req);
  if ("error" in auth) return fail(auth);
  const { sb } = auth;

  const { data: profiles, error } = await sb.from("profiles").select("id, name, email, role, client_id, title, color, created_at").order("created_at");
  if (error) return fail({ error: error.message, status: 500 });

  const authInfo = new Map<string, { blocked: boolean; lastSignInAt: string | null }>();
  for (let page = 1; ; page++) {
    const { data, error: e } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (e) return fail({ error: e.message, status: 500 });
    for (const u of data.users) {
      const banned = (u as { banned_until?: string | null }).banned_until;
      authInfo.set(u.id, { blocked: !!banned && new Date(banned).getTime() > Date.now(), lastSignInAt: u.last_sign_in_at ?? null });
    }
    if (data.users.length < 1000) break;
  }

  return Response.json({
    users: (profiles ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      role: p.role,
      clientId: p.client_id ?? undefined,
      title: p.title ?? undefined,
      color: p.color,
      createdAt: p.created_at,
      blocked: authInfo.get(p.id)?.blocked ?? false,
      lastSignInAt: authInfo.get(p.id)?.lastSignInAt ?? null,
    })),
  });
}

export async function POST(req: Request) {
  const auth = await requireAgency(req);
  if ("error" in auth) return fail(auth);
  const { sb } = auth;

  const body = (await req.json().catch(() => null)) as { name?: string; username?: string; password?: string; role?: string; clientId?: string; title?: string } | null;
  const name = body?.name?.trim() ?? "";
  const username = body?.username?.trim().toLowerCase() ?? "";
  const password = body?.password ?? "";
  const role = body?.role === "agency" ? "agency" : "client";
  const clientId = role === "client" ? body?.clientId?.trim() : undefined;
  if (name.length < 2 || name.length > 80) return fail({ error: "Informe o nome da pessoa (até 80 letras).", status: 400 });
  if (!USERNAME.test(username)) return fail({ error: "Usuário: de 3 a 32 letras minúsculas, números, ponto, hífen ou _ (sem espaço).", status: 400 });
  const passError = checkPassword(password);
  if (passError) return fail({ error: passError, status: 400 });
  const email = loginEmail(username);
  if ((body?.title?.length ?? 0) > 80) return fail({ error: "Cargo muito longo.", status: 400 });
  if (role === "client") {
    if (!clientId) return fail({ error: "Escolha o cliente.", status: 400 });
    const { data: c } = await sb.from("clients").select("id").eq("id", clientId).maybeSingle();
    if (!c) return fail({ error: "Cliente não encontrado.", status: 400 });
  }

  const { data: dup } = await sb.from("profiles").select("id").eq("email", email).maybeSingle();
  if (dup) return fail({ error: "Esse usuário já existe. Escolha outro.", status: 409 });

  // Reaproveita a conta do Auth se ela existir sem perfil (ex.: criada antes e removida do portal).
  let id: string | undefined;
  let created = false;
  for (let page = 1; !id; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return fail({ error: error.message, status: 500 });
    id = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (data.users.length < 1000) break;
  }
  if (!id) {
    const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
    if (error || !data.user) return fail({ error: error?.message ?? "Não foi possível criar a conta.", status: 500 });
    id = data.user.id;
    created = true;
  } else {
    const { error } = await sb.auth.admin.updateUserById(id, { password, ban_duration: "none" });
    if (error) return fail({ error: error.message, status: 500 });
  }

  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const title = body?.title?.trim() || null;
  const { error } = await sb.from("profiles").insert({ id, name, email, role, client_id: clientId ?? null, title, color });
  if (error) {
    if (created) await sb.auth.admin.deleteUser(id);
    return fail({ error: error.message, status: 500 });
  }
  return Response.json({ ok: true, id });
}

export async function PATCH(req: Request) {
  const auth = await requireAgency(req);
  if ("error" in auth) return fail(auth);
  const { sb, uid } = auth;

  const body = (await req.json().catch(() => null)) as { id?: string; action?: string; password?: string } | null;
  const id = body?.id;
  const action = body?.action;
  if (!id || (action !== "block" && action !== "unblock" && action !== "password")) return fail({ error: "Pedido inválido.", status: 400 });
  const { data: target } = await sb.from("profiles").select("id").eq("id", id).maybeSingle();
  if (!target) return fail({ error: "Acesso não encontrado.", status: 404 });

  if (action === "password") {
    const passError = checkPassword(body?.password ?? "");
    if (passError) return fail({ error: passError, status: 400 });
    const { error } = await sb.auth.admin.updateUserById(id, { password: body!.password! });
    if (error) return fail({ error: error.message, status: 500 });
    return Response.json({ ok: true });
  }

  if (id === uid) return fail({ error: "Você não pode bloquear o próprio acesso.", status: 400 });
  const { error } = await sb.auth.admin.updateUserById(id, { ban_duration: action === "block" ? BLOCK : "none" });
  if (error) return fail({ error: error.message, status: 500 });
  return Response.json({ ok: true });
}
