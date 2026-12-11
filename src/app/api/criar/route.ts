import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/*
 * Criar: gera uma imagem com a API da OpenAI.
 * A chave OPENAI_API_KEY fica só aqui no servidor (variável de ambiente da Vercel), nunca no navegador.
 * Quem chama precisa estar logado: a sessão do Supabase vai no cabeçalho Authorization,
 * e o banco confere acesso ao cliente e o limite do mês (creation_reserve).
 */

// Gerar uma imagem pode levar de 20 a 60 segundos.
export const maxDuration = 120;

const SIZES = new Set(["1024x1024", "1024x1536", "1536x1024"]);
const MAX_UPLOAD = 8 * 1024 * 1024;
const MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";
const QUALITY = process.env.OPENAI_IMAGE_QUALITY || "medium";

interface Body {
  clientId?: string;
  threadId?: string;
  prompt?: string;
  size?: string;
  /** Imagem do Storage usada como base ("sb:<cliente>/<arquivo>"): a última da conversa, uma referência ou foto do catálogo. */
  base?: string;
  /** Foto anexada agora, em data URL (image/png, jpeg ou webp). */
  upload?: string;
  sourceKind?: "ideia" | "pedido";
  sourceId?: string;
}

const fail = (status: number, error: string) => Response.json({ error }, { status });

function userClient(token: string): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function fromDataUrl(dataUrl: string): Blob | null {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_UPLOAD) return null;
  return new Blob([bytes], { type: m[1] });
}

/** Explica erros comuns da OpenAI em português. */
function openAiMessage(status: number, payload: unknown): string {
  const err = (payload as { error?: { code?: string; message?: string; type?: string } })?.error;
  const code = `${err?.code ?? ""} ${err?.type ?? ""}`;
  if (code.includes("moderation") || code.includes("content_policy")) {
    return "A OpenAI recusou este pedido pelas regras de conteúdo dela. Tente descrever de outro jeito (sem pessoas reais ou marcas de terceiros).";
  }
  if (status === 401) return "A chave da OpenAI é inválida. Confira a variável OPENAI_API_KEY na Vercel.";
  if (status === 429 || code.includes("insufficient_quota") || code.includes("billing")) {
    return "A conta da OpenAI está sem crédito ou atingiu o limite de uso. Adicione crédito em platform.openai.com.";
  }
  if (status === 403 && code.includes("verif")) {
    return "A OpenAI pede que a organização seja verificada para usar este modelo de imagem. Faça a verificação em platform.openai.com.";
  }
  return `A OpenAI não conseguiu gerar a imagem (${status}). ${err?.message ?? ""}`.trim();
}

export async function POST(req: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!SUPABASE_URL || !SUPABASE_KEY) return fail(503, "O Criar funciona só no site publicado, ligado ao Supabase.");
  if (!apiKey) return fail(503, "A geração de imagens ainda não foi ligada: falta a chave da OpenAI (OPENAI_API_KEY) na Vercel.");

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail(401, "Entre no The Frame para criar imagens.");

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return fail(400, "Pedido inválido.");
  }
  const prompt = (body.prompt ?? "").trim();
  const size = body.size && SIZES.has(body.size) ? body.size : "1024x1536";
  if (!body.clientId || !body.threadId) return fail(400, "Pedido inválido.");
  if (prompt.length < 3 || prompt.length > 4000) return fail(400, "Descreva a imagem (de 3 a 4000 caracteres).");

  const sb = userClient(token);
  const { data: auth, error: authError } = await sb.auth.getUser(token);
  if (authError || !auth.user) return fail(401, "Sessão expirada. Entre de novo.");

  // Reserva no banco: confere acesso ao cliente e o limite do mês.
  const reserve = await sb.rpc("creation_reserve", {
    p_client: body.clientId,
    p_thread: body.threadId,
    p_prompt: prompt,
    p_size: size,
    p_source_kind: body.sourceKind ?? null,
    p_source_id: body.sourceId ?? null,
  });
  if (reserve.error) return fail(403, reserve.error.message);
  const id = reserve.data as string;
  const cancel = () => sb.rpc("creation_cancel", { p_id: id });

  try {
    const { data: client } = await sb.from("clients").select("name, segment, brand_color, accent_color").eq("id", body.clientId).single();

    // Imagens de base: a do Storage (só do próprio cliente) e a foto anexada.
    const images: Blob[] = [];
    if (body.base) {
      const path = body.base.replace(/^sb:/, "");
      if (!path.startsWith(`${body.clientId}/`) || path.includes("..")) throw new Error("Imagem de base inválida.");
      const { data, error } = await sb.storage.from("media").download(path);
      if (error || !data) throw new Error("Não foi possível abrir a imagem de base.");
      images.push(data);
    }
    if (body.upload) {
      const blob = fromDataUrl(body.upload);
      if (!blob) throw new Error("A foto anexada precisa ser PNG, JPG ou WEBP de até 8 MB.");
      images.push(blob);
    }

    const brand = client
      ? `Marca: ${client.name}${client.segment ? ` (${client.segment})` : ""}. Cores da marca: ${client.brand_color}${client.accent_color ? ` e ${client.accent_color}` : ""}.`
      : "";
    const fullPrompt = [
      prompt,
      "",
      brand,
      "Imagem para Instagram com acabamento de fotografia publicitária profissional.",
      images.length ? "Use a(s) imagem(ns) enviada(s) como base e preserve fielmente o produto (formato, cor, pedras e detalhes)." : "",
      "Não invente logotipos nem textos que não foram pedidos.",
    ]
      .filter(Boolean)
      .join("\n");

    let res: Response;
    if (images.length) {
      const form = new FormData();
      form.append("model", MODEL);
      form.append("prompt", fullPrompt);
      form.append("size", size);
      form.append("quality", QUALITY);
      form.append("n", "1");
      images.forEach((b, i) => form.append("image[]", b, `base-${i}.${b.type.split("/")[1] ?? "png"}`));
      res = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${apiKey}` }, body: form });
    } else {
      res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: MODEL, prompt: fullPrompt, size, quality: QUALITY, n: 1 }),
      });
    }
    const payload = (await res.json().catch(() => null)) as { data?: { b64_json?: string }[] } | null;
    if (!res.ok) {
      await cancel();
      return fail(502, openAiMessage(res.status, payload));
    }
    const b64 = payload?.data?.[0]?.b64_json;
    if (!b64) throw new Error("A OpenAI não devolveu a imagem.");

    const path = `${body.clientId}/${crypto.randomUUID()}.png`;
    const up = await sb.storage.from("media").upload(path, Buffer.from(b64, "base64"), { contentType: "image/png", upsert: false });
    if (up.error) throw new Error(`Não foi possível salvar a imagem: ${up.error.message}`);
    const attach = await sb.rpc("creation_attach", { p_id: id, p_src: `sb:${path}` });
    if (attach.error) throw new Error(attach.error.message);

    return Response.json({ id });
  } catch (e) {
    await cancel();
    return fail(500, e instanceof Error ? e.message : "Não foi possível gerar a imagem.");
  }
}
