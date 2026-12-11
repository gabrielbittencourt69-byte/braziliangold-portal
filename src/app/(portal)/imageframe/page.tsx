"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Aperture, Copy, Download, ExternalLink, ImagePlus, Layers, Lightbulb, MessageSquarePlus, Package, Paperclip, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { downloadBlob, srcToBlob } from "@/lib/image";
import { fmt } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Avatar, Button, Media, PageHeader } from "@/components/kit";
import type { Client, Creation, CreationSize, MediaSrc } from "@/lib/types";

/*
 * ImageFrame: a imagem é gerada no ChatGPT da própria pessoa (sem custo para a agência)
 * e "revelada" aqui: a pessoa envia, arrasta ou cola (Ctrl+V) a imagem pronta.
 * O The Frame monta o pedido com a marca do cliente e guarda o histórico por conversa.
 */

const SIZES: { value: CreationSize; label: string; ratio: string; text: string }[] = [
  { value: "1024x1536", label: "Retrato", ratio: "aspect-[2/3]", text: "vertical (proporção 4:5, para feed e stories)" },
  { value: "1024x1024", label: "Quadrado", ratio: "aspect-square", text: "quadrada (proporção 1:1)" },
  { value: "1536x1024", label: "Paisagem", ratio: "aspect-[3/2]", text: "horizontal (proporção 3:2)" },
];
const sizeOf = (s: CreationSize) => SIZES.find((x) => x.value === s) ?? SIZES[0];

/** Pedido enviado ao ChatGPT que ainda espera a imagem voltar. Fica salvo neste navegador. */
interface Draft {
  id: string;
  threadId: string;
  prompt: string;
  size: CreationSize;
  hasBase: boolean;
  sourceKind?: "ideia" | "pedido";
  sourceId?: string;
  createdAt: string;
}

const newId = (p: string) => `${p}${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
const draftsKey = (clientId: string) => `theframe:imageframe:${clientId}`;

function readDrafts(clientId: string): Draft[] {
  try {
    return JSON.parse(localStorage.getItem(draftsKey(clientId)) ?? "[]") as Draft[];
  } catch {
    return [];
  }
}

/** Monta o texto completo para o ChatGPT, com a marca do cliente. */
function buildPrompt(client: Client, prompt: string, size: CreationSize, hasBase: boolean, followUp: boolean) {
  if (followUp) return [`Ajuste a última imagem: ${prompt}`, hasBase ? "Use também a imagem anexada." : "", "Mantenha o mesmo formato e o produto igual."].filter(Boolean).join("\n");
  return [
    `Crie uma imagem ${sizeOf(size).text} para o Instagram da marca ${client.name}${client.segment ? ` (${client.segment})` : ""}.`,
    "",
    prompt,
    "",
    `Cores da marca: ${client.brandColor}${client.accentColor ? ` e ${client.accentColor}` : ""}.`,
    hasBase ? "Use a imagem anexada como base e preserve fielmente o produto (formato, cor, pedras e detalhes)." : "",
    "Acabamento de fotografia publicitária profissional. Não invente logotipos nem textos que não foram pedidos.",
  ]
    .filter((l, i, a) => l !== "" || (a[i - 1] !== "" && i > 0))
    .join("\n")
    .trim();
}

export default function ImageFramePage() {
  const { db, client, me, can, addCreation, addCatalogItems, addIdea, removeCreation } = useStore();
  // Vindo de uma Ideia ou de um Pedido (?ideia=id ou ?pedido=id): começa com o pedido preenchido.
  const [prefill] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const idea = db.ideas.find((i) => i.id === q.get("ideia") && i.clientId === client?.id);
    const req = db.requests.find((r) => r.id === q.get("pedido") && r.clientId === client?.id);
    if (idea) return { text: [idea.title, idea.note].filter(Boolean).join(". "), source: { kind: "ideia" as const, id: idea.id }, src: idea.src };
    if (req) return { text: [`Pedido de ${req.requesterName}`, req.interests.join(", "), req.message].filter(Boolean).join(". "), source: { kind: "pedido" as const, id: req.id }, src: undefined };
    return null;
  });
  const [threadId, setThreadId] = useState(() => newId("t-"));
  const [prompt, setPrompt] = useState(prefill?.text ?? "");
  const [size, setSize] = useState<CreationSize>("1024x1536");
  const [base, setBase] = useState<{ src: MediaSrc; label: string } | null>(prefill?.src ? { src: prefill.src, label: "Referência da ideia" } : null);
  const [source, setSource] = useState(prefill?.source ?? null);
  const [drafts, setDrafts] = useState<Draft[]>(() => (client ? readDrafts(client.id) : []));
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const saveDrafts = (next: Draft[]) => {
    setDrafts(next);
    if (client) localStorage.setItem(draftsKey(client.id), JSON.stringify(next.slice(-30)));
  };

  const mine = useMemo(() => db.creations.filter((c) => c.clientId === client?.id), [db.creations, client?.id]);
  const threads = useMemo(() => {
    const m = new Map<string, { id: string; items: Creation[]; drafts: Draft[]; last: string; first: string; cover?: MediaSrc }>();
    const get = (id: string) => m.get(id) ?? m.set(id, { id, items: [], drafts: [], last: "", first: "" }).get(id)!;
    for (const c of mine) {
      const t = get(c.threadId);
      t.items.push(c);
      t.cover = c.src;
      if (c.createdAt > t.last) t.last = c.createdAt;
      t.first ||= c.prompt;
    }
    for (const d of drafts) {
      const t = get(d.threadId);
      t.drafts.push(d);
      if (d.createdAt > t.last) t.last = d.createdAt;
      t.first ||= d.prompt;
    }
    return [...m.values()].sort((a, b) => b.last.localeCompare(a.last));
  }, [mine, drafts]);

  const current = threads.find((t) => t.id === threadId);
  // Linha do tempo da conversa: imagens reveladas e pedidos esperando a imagem.
  const timeline = useMemo(() => {
    const items = (current?.items ?? []).map((c) => ({ at: c.createdAt, c, d: undefined as Draft | undefined }));
    const ds = (current?.drafts ?? []).map((d) => ({ at: d.createdAt, c: undefined as Creation | undefined, d }));
    return [...items, ...ds].sort((a, b) => a.at.localeCompare(b.at));
  }, [current]);
  const waiting = current?.drafts[current.drafts.length - 1];
  const followUp = !!current && (current.items.length > 0 || current.drafts.length > 0);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [timeline.length]);

  // Ctrl+V com uma imagem copiada do ChatGPT revela o pedido que está esperando.
  const reveal = (draft: Draft, file: Blob) => {
    if (!file.type.startsWith("image/")) return toast.error("Isso não é uma imagem.");
    if (file.size > 20 * 1024 * 1024) return toast.error("Imagem muito grande (máximo 20 MB).");
    try {
      addCreation({ threadId: draft.threadId, prompt: draft.prompt, size: draft.size, src: file, sourceKind: draft.sourceKind, sourceId: draft.sourceId });
      saveDrafts(drafts.filter((d) => d.id !== draft.id));
      toast.success("Imagem salva no ImageFrame.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  };
  const revealRef = useRef(reveal);
  useEffect(() => {
    revealRef.current = reveal;
  });
  useEffect(() => {
    if (!waiting) return;
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("textarea, input")) return;
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (file) {
        e.preventDefault();
        revealRef.current(waiting, file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [waiting]);

  if (!client || !me) return null;

  const send = async (open: boolean) => {
    const text = prompt.trim();
    if (text.length < 3) return;
    const full = buildPrompt(client, text, size, !!base, followUp);
    try {
      await navigator.clipboard.writeText(full);
    } catch {
      /* sem permissão de área de transferência: o link já leva o texto */
    }
    if (open) window.open(`https://chatgpt.com/?q=${encodeURIComponent(full)}`, "_blank", "noopener,noreferrer");
    saveDrafts([
      ...drafts,
      { id: newId("d-"), threadId, prompt: text, size, hasBase: !!base, sourceKind: source?.kind, sourceId: source?.id, createdAt: new Date().toISOString() },
    ]);
    setPrompt("");
    toast.success(open ? "Pedido aberto no ChatGPT e copiado." : "Pedido copiado. Cole no ChatGPT.", {
      description: base ? "Lembre de anexar a imagem de base lá no ChatGPT (use Baixar base)." : "Quando a imagem ficar pronta, traga para cá.",
    });
    setBase(null);
  };

  const newThread = () => {
    setThreadId(newId("t-"));
    setBase(null);
    setSource(null);
    setPrompt("");
  };

  return (
    <>
      <PageHeader
        title="ImageFrame"
        subtitle={`Imagens de ${client.name} criadas com IA. Descreva a ideia, crie no seu ChatGPT e traga a imagem pronta para cá.`}
        actions={
          <Button size="sm" onClick={newThread}>
            <MessageSquarePlus /> Nova conversa
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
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
                    }}
                    className={cn("flex w-full items-center gap-3 rounded-[4px] p-2 text-left transition-colors hover:bg-fill", t.id === threadId && "bg-fill")}
                  >
                    {t.cover ? (
                      <Media src={t.cover} className="size-10 shrink-0 rounded-[3px] object-cover" />
                    ) : (
                      <span className="grid size-10 shrink-0 place-items-center rounded-[3px] bg-fill-2 text-label-3">
                        <Aperture className="size-4" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-[13px] leading-snug">{t.first}</span>
                      <span className="text-[11.5px] text-label-3">
                        {t.items.length} {t.items.length === 1 ? "imagem" : "imagens"}
                        {t.drafts.length > 0 && ` · ${t.drafts.length} esperando`} · {fmt.dayMonth(t.last)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="order-1 flex min-h-[60dvh] flex-col tile lg:order-2">
          <div className="flex-1 space-y-8 overflow-y-auto p-4 sm:p-6">
            {timeline.length === 0 && (
              <div className="mx-auto max-w-md py-8 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                  <Aperture className="size-6" />
                </span>
                <p className="mt-4 text-[18px] font-semibold tracking-tight">O que vamos criar hoje?</p>
                <ol className="mx-auto mt-4 max-w-xs space-y-2 text-left text-[14px] text-label-2">
                  <li>
                    <b className="text-label">1.</b> Descreva a imagem aqui embaixo.
                  </li>
                  <li>
                    <b className="text-label">2.</b> Abra no ChatGPT: o pedido vai pronto, com a marca de {client.name}.
                  </li>
                  <li>
                    <b className="text-label">3.</b> Copie a imagem pronta e cole aqui (Ctrl+V), ou baixe e envie.
                  </li>
                </ol>
                <div className="mt-5 flex flex-col gap-2">
                  {[
                    "Anel solitário em ouro 18K sobre veludo verde, luz suave de estúdio, close",
                    "Fundo para stories de Natal em dourado e verde escuro, espaço livre no topo",
                    "Mão feminina usando pulseira dourada, luz de fim de tarde, estilo editorial",
                  ].map((ex) => (
                    <button key={ex} onClick={() => setPrompt(ex)} className="rounded-[4px] bg-fill px-3.5 py-2.5 text-left text-[13.5px] text-label-2 hover:bg-fill-2 hover:text-label">
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {timeline.map(({ c, d }) =>
              c ? (
                <CreationItem
                  key={c.id}
                  c={c}
                  canDelete={can("ideas.manage") || c.createdBy === me.id}
                  onBase={() => c.src && setBase({ src: c.src, label: "Imagem da conversa" })}
                  onCatalog={() => {
                    addCatalogItems([{ kind: "foto", title: c.prompt.slice(0, 70), description: "Criada no ImageFrame.", tags: { produto: [], colecao: [], campanha: [] }, src: c.src }]);
                    toast.success("Imagem enviada ao Catálogo.");
                  }}
                  onIdea={() => {
                    addIdea({ kind: "referencia", title: c.prompt.slice(0, 160), note: "Criada no ImageFrame.", src: c.src });
                    toast.success("Imagem salva em Ideias e Referências.");
                  }}
                  onDelete={() => {
                    removeCreation(c.id);
                    toast("Imagem excluída.");
                  }}
                />
              ) : d ? (
                <DraftItem
                  key={d.id}
                  d={d}
                  full={buildPrompt(client, d.prompt, d.size, d.hasBase, false)}
                  userId={me.id}
                  onReveal={(f) => reveal(d, f)}
                  onDiscard={() => saveDrafts(drafts.filter((x) => x.id !== d.id))}
                />
              ) : null
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-hairline p-3 sm:p-4">
            {(base || source) && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {base && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-fill py-1 pr-1 pl-1 text-[12.5px]">
                    <Media src={base.src} className="size-7 rounded-full object-cover" />
                    Base: {base.label}
                    <button
                      aria-label="Baixar a imagem de base"
                      title="Baixar para anexar no ChatGPT"
                      onClick={async () => downloadBlob(await srcToBlob(base.src), "base.png")}
                      className="grid size-6 place-items-center rounded-full hover:bg-fill-2"
                    >
                      <Download className="size-3.5" />
                    </button>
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
            {followUp && <p className="mb-2 text-[12px] text-label-3">Nesta conversa, o pedido sai como ajuste da última imagem. Use &quot;Só copiar&quot; para colar no mesmo chat do ChatGPT.</p>}
            <div className="flex items-end gap-2">
              <button
                type="button"
                title="Escolher uma foto de base (produto ou referência)"
                aria-label="Escolher foto de base"
                onClick={() => fileRef.current?.click()}
                className="grid size-10 shrink-0 place-items-center rounded-[4px] text-label-2 hover:bg-fill hover:text-label"
              >
                <Paperclip className="size-5" />
              </button>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(true);
                  }
                }}
                rows={2}
                maxLength={4000}
                placeholder={followUp ? "Peça um ajuste: fundo mais escuro, versão para stories..." : "Descreva a imagem que você quer"}
                className="max-h-48 min-h-11 flex-1 resize-y rounded-[4px] bg-transparent px-3 py-2.5 text-[15px] ring-1 ring-hairline outline-none ring-inset placeholder:text-label-3 focus:ring-2 focus:ring-ink/40"
              />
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
              <span className="ml-auto flex gap-2">
                <Button size="sm" variant="plain" disabled={prompt.trim().length < 3} onClick={() => void send(false)}>
                  <Copy /> Só copiar
                </Button>
                <Button size="sm" variant="primary" disabled={prompt.trim().length < 3} onClick={() => void send(true)}>
                  <ExternalLink /> Abrir no ChatGPT
                </Button>
              </span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setBase({ src: f, label: f.name });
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

/** Pedido que foi para o ChatGPT e espera a imagem voltar. */
function DraftItem({ d, full, userId, onReveal, onDiscard }: { d: Draft; full: string; userId: string; onReveal: (f: Blob) => void; onDiscard: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div className="space-y-3">
      <PromptBubble text={d.prompt} userId={userId} />
      <div className="pl-9">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const f = e.dataTransfer.files[0];
            if (f) onReveal(f);
          }}
          className={cn(
            "flex w-full max-w-sm flex-col items-center justify-center gap-2 rounded-[4px] border-2 border-dashed px-6 text-center transition-colors",
            sizeOf(d.size).ratio,
            over ? "border-brand bg-brand-soft" : "border-hairline bg-fill/40 hover:border-label-3"
          )}
        >
          <Upload className="size-6 text-label-2" />
          <span className="text-[14px] font-medium">Trazer a imagem pronta</span>
          <span className="text-[12.5px] text-label-2">Cole aqui com Ctrl+V, arraste ou clique para enviar a imagem que o ChatGPT criou.</span>
        </button>
        <div className="mt-2 flex flex-wrap gap-1">
          <Button size="sm" variant="plain" onClick={() => window.open(`https://chatgpt.com/?q=${encodeURIComponent(full)}`, "_blank", "noopener,noreferrer")}>
            <ExternalLink /> Abrir de novo
          </Button>
          <Button
            size="sm"
            variant="plain"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(full);
                toast.success("Pedido copiado.");
              } catch {
                toast.error("Não foi possível copiar.");
              }
            }}
          >
            <Copy /> Copiar pedido
          </Button>
          <Button size="sm" variant="plain" className="hover:text-danger" onClick={onDiscard}>
            <X /> Descartar
          </Button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onReveal(f);
            e.target.value = "";
          }}
        />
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
        <Media src={c.src} className={cn("w-full max-w-sm rounded-[4px] bg-fill object-cover", sizeOf(c.size).ratio)} />
        <div className="mt-2 flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="plain"
            onClick={async () => {
              try {
                const b = await srcToBlob(c.src!);
                const ext = b.type.includes("png") ? "png" : b.type.includes("webp") ? "webp" : "jpg";
                downloadBlob(b, `${c.prompt.slice(0, 40).replace(/[^\p{L}\p{N} ]/gu, "").trim() || "imagem"}.${ext}`);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Não foi possível baixar.");
              }
            }}
          >
            <Download /> Baixar
          </Button>
          <Button size="sm" variant="plain" onClick={onBase} title="Usar como base do próximo pedido">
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
