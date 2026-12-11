import type { SupabaseClient } from "@supabase/supabase-js";

/* Arquivos ficam no bucket privado "media", em <client_id>/<uuid>.<ext>.
   No banco a referência é guardada como "sb:<caminho>"; na tela vira uma URL assinada. */

export const BUCKET = "media";
const PREFIX = "sb:";
const SIGN_SECONDS = 12 * 3600;
const REFRESH_AFTER = 6 * 3600_000;

const signed = new Map<string, { url: string; at: number }>();
const uploaded = new WeakMap<Blob, string>();

export const isStorageRef = (v: unknown): v is string => typeof v === "string" && v.startsWith(PREFIX);

/** URL para exibir uma referência "sb:..." (undefined enquanto a assinatura não chega). */
export function storageUrl(ref: string) {
  return signed.get(ref.slice(PREFIX.length))?.url;
}

const isPlain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

function collect(value: unknown, out: Set<string>) {
  if (isStorageRef(value)) out.add(value.slice(PREFIX.length));
  else if (Array.isArray(value)) value.forEach((v) => collect(v, out));
  else if (isPlain(value)) Object.values(value).forEach((v) => collect(v, out));
}

/** Assina (em lote) todos os arquivos referenciados que ainda não têm URL válida. */
export async function signAll(sb: SupabaseClient, value: unknown) {
  const paths = new Set<string>();
  collect(value, paths);
  const now = Date.now();
  const todo = [...paths].filter((p) => {
    const c = signed.get(p);
    return !c || now - c.at > REFRESH_AFTER;
  });
  for (let i = 0; i < todo.length; i += 100) {
    const chunk = todo.slice(i, i + 100);
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(chunk, SIGN_SECONDS);
    if (error) throw error;
    for (const d of data ?? []) {
      if (d.path && d.signedUrl) signed.set(d.path, { url: d.signedUrl, at: now });
    }
  }
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

async function upload(sb: SupabaseClient, blob: Blob, clientId: string) {
  const known = uploaded.get(blob);
  if (known) return known;
  const ext = EXT[blob.type] ?? (blob instanceof File && blob.name.includes(".") ? blob.name.split(".").pop()!.toLowerCase() : "bin");
  const path = `${clientId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || undefined, upsert: false });
  if (error) throw error;
  // Enquanto a tela não recarrega, mostra o próprio arquivo local.
  signed.set(path, { url: URL.createObjectURL(blob), at: Number.MAX_SAFE_INTEGER });
  const ref = PREFIX + path;
  uploaded.set(blob, ref);
  return ref;
}

/** Envia os Blobs encontrados no valor e devolve uma cópia com referências "sb:...". */
export async function materialize<T>(sb: SupabaseClient, value: T, clientId: string): Promise<T> {
  const walk = async (v: unknown): Promise<unknown> => {
    if (v instanceof Blob) return upload(sb, v, clientId);
    if (Array.isArray(v)) return Promise.all(v.map(walk));
    if (isPlain(v)) {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) out[k] = await walk(x);
      return out;
    }
    return v;
  };
  return (await walk(value)) as T;
}
