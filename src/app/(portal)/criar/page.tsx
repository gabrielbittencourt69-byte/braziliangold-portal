"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Download, ImagePlus, Layers, Lightbulb, MessageSquarePlus, Package, Paperclip, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { supabase } from "@/lib/supabase/client";
import { isStorageRef } from "@/lib/supabase/media";
import { blobToImage, downloadBlob, loadImage, srcToBlob } from "@/lib/image";
import { fmt } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Avatar, Button, Media, PageHeader } from "@/components/kit";
import type { Creation, CreationSize, MediaSrc } from "@/lib/types";

const SIZES: { value: CreationSize; label: string; ratio: string }[] = [
  { value: "1024x1536", label: "Retrato", ratio: "aspect-[2/3]" },
  { value: "1024x1024", label: "Quadrado", ratio: "aspect-square" },
  { value: "1536x1024", label: "Paisagem", ratio: "aspect-[3/2]" },
];
const ratioOf = (s: CreationSize) => SIZES.find((x) => x.value === s)?.ratio ?? "aspect-[2/3]";

/** Imagem de base: um arquivo do Storage (vai só a referência) ou uma foto reduzida (vai o conteúdo). */
type Base = { ref: string; preview: MediaSrc; label: string } | { dataUrl: string; preview: string; label: string };

const newThreadId = () => `t-${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;

/** Reduz a foto para no máximo 1536 px (o envio ao servidor tem limite de tamanho). */
async function toDataUrl(src: Blob | string, max = 1536): Promise<string> {
  const img = src instanceof Blob ? await blobToImage(src) : await loadImage(src);
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * k);
  canvas.height = Math.round(img.naturalHeight * k);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.9);
}

async function baseFrom(src: MediaSrc, label: string): Promise<Base> {
  if (typeof src === "string" && isStorageRef(src)) return { ref: src, preview: src, label };
  const blob = src instanceof Blob ? src : await srcToBlob(src);
  const dataUrl = await toDataUrl(blob);
  return { dataUrl, preview: dataUrl, label };
}

interface Pending {
  threadId: string;
  prompt: string;
  size: CreationSize;
}

export default function CriarPage() {
  const { db, client, me, mode, can, refresh, addCatalogItems, addIdea, removeCreation } = useStore();
  const remote = mode === "supabase";
  // Vindo de uma Ideia ou de um Pedido (?ideia=id ou ?pedido=id): começa com o pedido preenchido.
  const [prefill] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const idea = db.ideas.find((i) => i.id === q.get("ideia") && i.clientId === client?.id);
    const req = db.requests.find((r) => r.id === q.get("pedido") && r.clientId === client?.id);
    if (idea) return { text: [idea.title, idea.note].filter(Boolean).join(". "), source: { kind: "ideia" as const, id: idea.id }, src: idea.src };
    if (req) return { text: [`Pedido de ${req.requesterName}`, req.interests.join(", "), req.message].filter(Boolean).join(". "), source: { kind: "pedido" as const, id: req.id }, src: undefined };
    return null;
  });
  const [threadId, setThreadId] = useState<string>(() => newThreadId());
  const [prompt, setPrompt] = useState(prefill?.text ?? "");
  const [size, setSize] = useState<CreationSize>("1024x1536");
  const [base, setBase] = useState<Base | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState("");
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [source, setSource] = useState<{ kind: "ideia" | "pedido"; id: string } | null>(prefill?.source ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const mine = useMemo(() => db.creations.filter((c) => c.clientId === client?.id), [db.creations, client?.id]);
  const threads = useMemo(() => {
    const m = new Map<string, Creation[]>();
    for (const c of mine) m.set(c.threadId, [...(m.get(c.threadId) ?? []), c]);
    return [...m.entries()].map(([id, items]) => ({ id, items, last: items[items.length - 1] })).sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
  }, [mine]);
  const current = threads.find((t) => t.id === threadId)?.items ?? [];
  const lastImage = current[current.length - 1];
  const isClient = me?.role === "client";

  const loadUsage = useCallback(async () => {
    if (!remote || !client) return;
    const { data } = await supabase().rpc("creation_usage", { p_client: client.id });
    if (data) setUsage(data as { used: number; limit: number });
  }, [remote, client]);

  useEffect(() => {
    let alive = true;
    if (remote && client)
      supabase()
        .rpc("creation_usage", { p_client: client.id })
        .then(({ data }) => {
          if (alive && data) setUsage(data as { used: number; limit: number });
        });
    return () => {
      alive = false;
    };
  }, [remote, client]);

  // A imagem da referência (se houver) vira a base do primeiro pedido.
  useEffect(() => {
    if (!prefill?.src) return;
    let alive = true;
    baseFrom(prefill.src, "Referência da ideia")
      .then((b) => alive && setBase(b))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [prefill]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [current.length, pending]);

  if (!client || !me) return null;

  const attach = async (f?: File | null) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast.error("Envie uma foto PNG, JPG ou WEBP.");
    try {
      setBase({ ...(await baseFrom(f, f.name)) });
    } catch {
      toast.error("Não foi possível abrir a foto.");
    }
  };

  const send = async () => {
    const text = prompt.trim();
    if (text.length < 3 || pending) return;
    setError("");
    const req: Pending = { threadId, prompt: text, size };
    setPending(req);
    setPrompt("");
    try {
      const { data } = await supabase().auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Sessão expirada. Entre de novo.");
      // Sem base escolhida, um ajuste na conversa parte da última imagem dela.
      const useBase = base ?? (lastImage?.src && typeof lastImage.src === "string" ? ({ ref: lastImage.src, preview: lastImage.src, label: "" } as Base) : null);
      const res = await fetch("/api/criar", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          clientId: client.id,
          threadId,
          prompt: text,
          size,
          base: useBase && "ref" in useBase ? useBase.ref : undefined,
          upload: useBase && "dataUrl" in useBase ? useBase.dataUrl : undefined,
          sourceKind: source?.kind,
          sourceId: source?.id,
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(out.error || "Não foi possível gerar a imagem.");
      setBase(null);
      await refresh();
      void loadUsage();
    } catch (e) {
      setPrompt(text);
      setError(e instanceof Error ? e.message : "Não foi possível gerar a imagem.");
    } finally {
      setPending(null);
    }
  };

  const newThread = () => {
    setThreadId(newThreadId());
    setBase(null);
    setSource(null);
    setError("");
  };

  const limitReached = isClient && usage ? usage.used >= usage.limit : false;
  const disabled = !remote || !!pending || limitReached;

  return (
    <>
      <PageHeader
        title="Criar"
        subtitle={`Imagens com IA para ${client.name}. Descreva o que precisa, anexe uma foto do produto se quiser e peça ajustes na conversa.`}
        actions={
          <div className="flex items-center gap-3">
            {usage && (
              <span className="text-[13px] text-label-2 tabular-nums">
                {isClient ? `${usage.used} de ${usage.limit} este mês` : `${usage.used} ${usage.used === 1 ? "imagem" : "imagens"} este mês`}
              </span>
            )}
            <Button size="sm" onClick={newThread}>
              <MessageSquarePlus /> Nova conversa
            </Button>
          </div>
        }
      />

      {!remote && (
        <p className="mb-6 border-l-2 border-hairline pl-4 text-[14px] text-label-2">
          O Criar funciona no site publicado, ligado ao Supabase e à chave da OpenAI. Aqui você vê só a tela.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Conversas */}
        <aside className="order-2 lg:order-1">
          <p className="dot-label mb-3">Conversas</p>
          {threads.length === 0 ? (
            <p className="text-[13.5px] text-label-3">As conversas aparecem aqui.</p>
          ) : (
            <ul className="space-y-1">
              {threads.map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => {
                      setThreadId(t.id);
                      setBase(null);
                      setError("");
                    }}
                    className={cn("flex w-full items-center gap-3 rounded-[4px] p-2 text-left transition-colors hover:bg-fill", t.id === threadId && "bg-fill")}
                  >
                    <Media src={t.last.src} className="size-10 shrink-0 rounded-[3px] object-cover" />
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-[13px] leading-snug">{t.items[0].prompt}</span>
                      <span className="text-[11.5px] text-label-3">
                        {t.items.length} {t.items.length === 1 ? "imagem" : "imagens"} · {fmt.dayMonth(t.last.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Conversa atual */}
        <section className="order-1 flex min-h-[60dvh] flex-col tile lg:order-2">
          <div className="flex-1 space-y-8 overflow-y-auto p-4 sm:p-6">
            {current.length === 0 && !pending && (
              <div className="mx-auto max-w-md py-10 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                  <Wand2 className="size-6" />
                </span>
                <p className="mt-4 text-[18px] font-semibold tracking-tight">O que vamos criar hoje?</p>
                <p className="mt-1 text-[14.5px] text-label-2">Exemplos:</p>
                <div className="mt-4 flex flex-col gap-2">
                  {[
                    "Anel solitário em ouro 18K sobre veludo verde, luz suave de estúdio, close",
                    "Fundo para stories de Natal com tons de dourado e verde escuro, espaço livre no topo",
                    "Mão feminina usando pulseira dourada, luz de fim de tarde, estilo editorial",
                  ].map((ex) => (
                    <button key={ex} onClick={() => setPrompt(ex)} disabled={!remote} className="rounded-[4px] bg-fill px-3.5 py-2.5 text-left text-[13.5px] text-label-2 hover:bg-fill-2 hover:text-label">
                      {ex}
                    </button>
                  ))}
                </div>
                <p className="mt-5 text-[12.5px] text-label-3">Para joias reais, anexe a foto do produto: a IA cria o cenário e tenta manter a peça igual.</p>
              </div>
            )}

            {current.map((c) => (
              <CreationItem
                key={c.id}
                c={c}
                canDelete={can("ideas.manage")}
                onBase={() => c.src && setBase({ ref: c.src as string, preview: c.src, label: "Imagem da conversa" })}
                onCatalog={() => {
                  addCatalogItems([{ kind: "foto", title: c.prompt.slice(0, 70), description: "Criada com IA na seção Criar.", tags: { produto: [], colecao: [], campanha: [] }, src: c.src }]);
                  toast.success("Imagem enviada ao Catálogo.");
                }}
                onIdea={() => {
                  addIdea({ kind: "referencia", title: c.prompt.slice(0, 160), note: "Criada com IA na seção Criar.", src: c.src });
                  toast.success("Imagem salva em Ideias e Referências.");
                }}
                onDelete={() => {
                  removeCreation(c.id);
                  toast("Imagem excluída.");
                }}
              />
            ))}

            {pending && pending.threadId === threadId && (
              <div className="space-y-3">
                <PromptBubble text={pending.prompt} userId={me.id} />
                <div className={cn("relative w-full max-w-sm overflow-hidden rounded-[4px] bg-fill", ratioOf(pending.size))}>
                  <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-fill via-fill-2 to-fill" />
                  <div className="absolute inset-0 grid place-items-center p-6 text-center">
                    <p className="text-[13.5px] text-label-2">
                      <Sparkles className="mx-auto mb-2 size-5" />
                      Criando a imagem…
                      <br />
                      <span className="text-[12px] text-label-3">costuma levar de 20 a 60 segundos</span>
                    </p>
                  </div>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Caixa de pedido */}
          <div className="border-t border-hairline p-3 sm:p-4">
            {error && (
              <p className="mb-3 rounded-[4px] bg-danger/10 px-3 py-2 text-[13.5px] text-danger" role="alert">
                {error}
              </p>
            )}
            {limitReached && <p className="mb-3 text-[13.5px] text-label-2">Vocês usaram as {usage?.limit} imagens deste mês. Fale com a agência para liberar mais.</p>}
            {(base || source) && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {base && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-fill py-1 pr-1 pl-1 text-[12.5px]">
                    <Media src={base.preview} className="size-7 rounded-full object-cover" />
                    Base: {base.label || "imagem"}
                    <button aria-label="Tirar imagem de base" onClick={() => setBase(null)} className="grid size-6 place-items-center rounded-full hover:bg-fill-2">
                      <X className="size-3.5" />
                    </button>
                  </span>
                )}
                {source && (
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] text-label-2">
                    {source.kind === "ideia" ? <Lightbulb className="size-3.5" /> : <Package className="size-3.5" />}
                    A partir {source.kind === "ideia" ? "de uma ideia" : "de um pedido"}
                  </span>
                )}
              </div>
            )}
            {!base && lastImage && <p className="mb-2 text-[12px] text-label-3">O próximo pedido ajusta a última imagem desta conversa.</p>}
            <div className="flex items-end gap-2">
              <button
                type="button"
                title="Anexar foto (produto ou referência)"
                aria-label="Anexar foto"
                disabled={disabled}
                onClick={() => fileRef.current?.click()}
                className="grid size-10 shrink-0 place-items-center rounded-[4px] text-label-2 hover:bg-fill hover:text-label disabled:opacity-40"
              >
                <Paperclip className="size-5" />
              </button>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                disabled={disabled}
                rows={2}
                maxLength={4000}
                placeholder={lastImage ? "Peça um ajuste: fundo mais escuro, versão para stories..." : "Descreva a imagem que você quer"}
                className="max-h-48 min-h-11 flex-1 resize-y rounded-[4px] bg-transparent px-3 py-2.5 text-[15px] ring-1 ring-hairline outline-none ring-inset placeholder:text-label-3 focus:ring-2 focus:ring-ink/40 disabled:opacity-60"
              />
              <Button variant="primary" onClick={() => void send()} disabled={disabled || prompt.trim().length < 3} aria-label="Criar imagem" className="size-10 shrink-0 p-0">
                <ArrowUp />
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Layers className="size-3.5 text-label-3" />
              {SIZES.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setSize(s.value)}
                  className={cn("rounded-full px-2.5 py-1 text-[12px] transition-colors", size === s.value ? "bg-ink text-on-ink" : "text-label-2 hover:bg-fill")}
                >
                  {s.label}
                </button>
              ))}
              <span className="ml-auto text-[11.5px] text-label-3">Enter envia · Shift+Enter quebra linha</span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                void attach(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        </section>
      </div>
    </>
  );
}

function PromptBubble({ text, userId }: { text: string; userId: string }) {
  const { db } = useStore();
  const u = db.users.find((x) => x.id === userId);
  return (
    <div className="flex items-start gap-2.5">
      <Avatar user={u} size={26} />
      <div className="min-w-0">
        <p className="text-[12px] text-label-3">{u?.name ?? "Alguém"}</p>
        <p className="mt-0.5 text-[15px] leading-relaxed whitespace-pre-line">{text}</p>
      </div>
    </div>
  );
}

function CreationItem({
  c,
  canDelete,
  onBase,
  onCatalog,
  onIdea,
  onDelete,
}: {
  c: Creation;
  canDelete: boolean;
  onBase: () => void;
  onCatalog: () => void;
  onIdea: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="space-y-3">
      <PromptBubble text={c.prompt} userId={c.createdBy} />
      <div className="pl-9">
        <Media src={c.src} className={cn("w-full max-w-sm rounded-[4px] bg-fill object-cover", ratioOf(c.size))} />
        <div className="mt-2 flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="plain"
            onClick={async () => {
              try {
                const b = await srcToBlob(c.src!);
                downloadBlob(b, `${c.prompt.slice(0, 40).replace(/[^\p{L}\p{N} ]/gu, "").trim() || "criacao"}.png`);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Não foi possível baixar.");
              }
            }}
          >
            <Download /> Baixar
          </Button>
          <Button size="sm" variant="plain" onClick={onBase} title="Usar esta imagem como base do próximo pedido">
            <ImagePlus /> Usar como base
          </Button>
          <Button size="sm" variant="plain" onClick={onCatalog}>
            <Package /> Catálogo
          </Button>
          <Button size="sm" variant="plain" onClick={onIdea}>
            <Lightbulb /> Ideias
          </Button>
          {canDelete && (
            <Button size="sm" variant="plain" className="hover:text-danger" onClick={onDelete}>
              <Trash2 /> Excluir
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
