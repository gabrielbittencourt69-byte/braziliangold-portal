"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Aperture, Download, Layers, Lightbulb, Loader2, MessageSquarePlus, Package, Paperclip, RotateCcw, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { downloadBlob, srcToBlob } from "@/lib/image";
import { fmt } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Avatar, Button, Media, PageHeader } from "@/components/kit";
import { MAX_REVISIONS, type Creation, type CreationSize, type MediaSrc } from "@/lib/types";

/*
 * ImageFrame: o cliente descreve a imagem e aguarda. O robô da agência (Codex CLI rodando no
 * computador da agência, com a assinatura do ChatGPT) pega os pedidos da fila, gera e devolve.
 * Cada imagem aceita até 3 revisões pedidas pelo cliente.
 */

const SIZES: { value: CreationSize; label: string; ratio: string }[] = [
  { value: "1024x1536", label: "Retrato", ratio: "aspect-[2/3]" },
  { value: "1024x1024", label: "Quadrado", ratio: "aspect-square" },
  { value: "1536x1024", label: "Paisagem", ratio: "aspect-[3/2]" },
];
const sizeOf = (s: CreationSize) => SIZES.find((x) => x.value === s) ?? SIZES[0];
const newThreadId = () => `t-${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;

export default function ImageFramePage() {
  const { db, client, me, mode, can, requestCreation, retryCreation, addCatalogItems, addIdea, removeCreation } = useStore();
  const isAgency = can("ideas.manage");
  // Vindo de uma Ideia ou de um Pedido (?ideia=id ou ?pedido=id): começa com o pedido preenchido.
  const [prefill] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const idea = db.ideas.find((i) => i.id === q.get("ideia") && i.clientId === client?.id);
    const req = db.requests.find((r) => r.id === q.get("pedido") && r.clientId === client?.id);
    if (idea) return { text: [idea.title, idea.note].filter(Boolean).join(". "), source: { kind: "ideia" as const, id: idea.id }, src: idea.src };
    if (req) return { text: [req.interests.join(", "), req.message].filter(Boolean).join(". "), source: { kind: "pedido" as const, id: req.id }, src: undefined };
    return null;
  });
  const [threadId, setThreadId] = useState(newThreadId);
  const [prompt, setPrompt] = useState(prefill?.text ?? "");
  const [size, setSize] = useState<CreationSize>("1024x1536");
  const [base, setBase] = useState<{ src: MediaSrc; label: string } | null>(prefill?.src ? { src: prefill.src, label: "Referência da ideia" } : null);
  const [source, setSource] = useState(prefill?.source ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const mine = useMemo(() => db.creations.filter((c) => c.clientId === client?.id), [db.creations, client?.id]);
  const threads = useMemo(() => {
    const m = new Map<string, Creation[]>();
    for (const c of mine) m.set(c.threadId, [...(m.get(c.threadId) ?? []), c]);
    return [...m.entries()]
      .map(([id, items]) => ({ id, items, last: items[items.length - 1], cover: [...items].reverse().find((c) => c.src)?.src }))
      .sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
  }, [mine]);
  const items = useMemo(() => mine.filter((c) => c.threadId === threadId), [mine, threadId]);
  const last = items[items.length - 1];
  const queue = useMemo(() => db.creations.filter((c) => c.status === "fila" || c.status === "gerando"), [db.creations]);

  // Situação da conversa: novo pedido, aguardando, revisão ou revisões esgotadas.
  const busy = last && (last.status === "fila" || last.status === "gerando");
  const revisionOf = last?.status === "pronta" ? last : undefined;
  const left = revisionOf ? MAX_REVISIONS - revisionOf.revision : MAX_REVISIONS;
  const blocked = !!revisionOf && left <= 0 && !isAgency;
  const failed = last?.status === "erro";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [items.length, last?.status]);

  if (!client || !me) return null;

  const send = () => {
    const text = prompt.trim();
    if (text.length < 3 || busy || blocked) return;
    try {
      requestCreation({
        threadId,
        prompt: text,
        size,
        baseSrc: base?.src,
        parentId: revisionOf?.id,
        sourceKind: revisionOf ? undefined : source?.kind,
        sourceId: revisionOf ? undefined : source?.id,
      });
      setPrompt("");
      setBase(null);
      toast.success(revisionOf ? "Revisão pedida." : "Pedido enviado.", { description: "Você recebe um aviso quando a imagem ficar pronta." });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível enviar.");
    }
  };

  const newThread = () => {
    setThreadId(newThreadId());
    setBase(null);
    setSource(null);
    setPrompt("");
  };

  const placeholder = busy
    ? "Aguarde a imagem ficar pronta para pedir uma revisão."
    : blocked
      ? `As ${MAX_REVISIONS} revisões desta imagem já foram usadas. Comece uma nova conversa.`
      : revisionOf
        ? "Peça um ajuste: fundo mais escuro, mais brilho na peça, versão para stories..."
        : "Descreva a imagem que você quer";

  return (
    <>
      <PageHeader
        title="ImageFrame"
        subtitle={`Imagens de ${client.name} criadas com IA. Descreva o que precisa e aguarde: a imagem chega aqui e você pode pedir até ${MAX_REVISIONS} revisões.`}
        actions={
          <Button size="sm" onClick={newThread}>
            <MessageSquarePlus /> Nova conversa
          </Button>
        }
      />

      {mode !== "supabase" && (
        <p className="mb-4 border-l-2 border-hairline pl-3 text-[13px] text-label-2">No modo demonstração os pedidos ficam na fila: o robô que gera as imagens roda só com o site publicado.</p>
      )}
      {isAgency && queue.length > 0 && (
        <p className="mb-4 flex flex-wrap items-center gap-2 rounded-[4px] bg-fill px-3.5 py-2.5 text-[13.5px]">
          <Loader2 className="size-4 animate-spin text-label-2" />
          <b>{queue.length}</b> {queue.length === 1 ? "pedido" : "pedidos"} na fila de todos os clientes. O robô precisa estar aberto no seu computador:
          <code className="rounded-[3px] bg-fill-2 px-1.5 py-0.5 text-[12.5px]">npm run imageframe</code>
        </p>
      )}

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
                      setSource(null);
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
                      <span className="line-clamp-2 text-[13px] leading-snug">{t.items[0].prompt}</span>
                      <span className="text-[11.5px] text-label-3">
                        {statusShort(t.last)} · {fmt.dayMonth(t.last.createdAt)}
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
            {items.length === 0 && (
              <div className="mx-auto max-w-md py-8 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                  <Aperture className="size-6" />
                </span>
                <p className="mt-4 text-[18px] font-semibold tracking-tight">O que vamos criar hoje?</p>
                <p className="mt-1 text-[14px] text-label-2">
                  Descreva a imagem e envie. Ela fica pronta em alguns minutos e você pode pedir até {MAX_REVISIONS} revisões.
                </p>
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
                <p className="mt-4 text-[12.5px] text-label-3">Para joias reais, anexe a foto do produto: a IA cria o cenário e tenta manter a peça igual.</p>
              </div>
            )}

            {items.map((c) => (
              <CreationItem
                key={c.id}
                c={c}
                queuePos={c.status === "fila" ? queue.filter((q) => q.status === "fila" && q.createdAt <= c.createdAt).length : 0}
                isAgency={isAgency}
                canDelete={isAgency || c.createdBy === me.id}
                onRetry={() => retryCreation(c.id)}
                onCatalog={() => {
                  addCatalogItems([{ kind: "foto", title: c.prompt.slice(0, 70), description: "Criada no ImageFrame.", tags: { produto: [], colecao: [], campanha: [] }, src: c.src }]);
                  toast.success("Imagem enviada ao Catálogo.");
                }}
                onIdea={() => {
                  addIdea({ kind: "referencia", title: c.prompt.slice(0, 160), note: "Criada no ImageFrame.", src: c.src });
                  toast.success("Imagem salva em Ideias e Referências.");
                }}
                onDelete={() => {
                  try {
                    removeCreation(c.id);
                    toast("Imagem excluída.");
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Não foi possível excluir.");
                  }
                }}
              />
            ))}
            <div ref={endRef} />
          </div>

          <div className="border-t border-hairline p-3 sm:p-4">
            {(base || (source && !revisionOf)) && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {base && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-fill py-1 pr-1 pl-1 text-[12.5px]">
                    <Media src={base.src} className="size-7 rounded-full object-cover" />
                    Base: {base.label}
                    <button aria-label="Tirar imagem de base" onClick={() => setBase(null)} className="grid size-6 place-items-center rounded-full hover:bg-fill-2">
                      <X className="size-3.5" />
                    </button>
                  </span>
                )}
                {source && !revisionOf && (
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] text-label-2">
                    {source.kind === "ideia" ? <Lightbulb className="size-3.5" /> : <Package className="size-3.5" />}
                    A partir {source.kind === "ideia" ? "de uma ideia" : "de um pedido"}
                  </span>
                )}
              </div>
            )}
            {revisionOf && !blocked && (
              <p className="mb-2 text-[12.5px] text-label-2">
                Revisão da última imagem · <b className="text-label">{isAgency && left <= 0 ? "agência (sem limite)" : `${left} de ${MAX_REVISIONS} restantes`}</b>
              </p>
            )}
            {failed && <p className="mb-2 text-[12.5px] text-label-2">O último pedido não deu certo. Você pode pedir de novo com outras palavras.</p>}
            <div className="flex items-end gap-2">
              <button
                type="button"
                title="Anexar foto de base (produto ou referência)"
                aria-label="Anexar foto de base"
                disabled={!!busy || blocked}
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
                    send();
                  }
                }}
                disabled={!!busy || blocked}
                rows={2}
                maxLength={4000}
                placeholder={placeholder}
                className="max-h-48 min-h-11 flex-1 resize-y rounded-[4px] bg-transparent px-3 py-2.5 text-[15px] ring-1 ring-hairline outline-none ring-inset placeholder:text-label-3 focus:ring-2 focus:ring-ink/40 disabled:opacity-60"
              />
              <Button variant="primary" aria-label="Enviar pedido" disabled={prompt.trim().length < 3 || !!busy || blocked} onClick={send}>
                <Send />
              </Button>
            </div>
            {!revisionOf && (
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
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f && f.size > 15 * 1024 * 1024) toast.error("Foto muito grande (máximo 15 MB).");
                else if (f) setBase({ src: f, label: f.name });
                e.target.value = "";
              }}
            />
          </div>
        </section>
      </div>
    </>
  );
}

function statusShort(c: Creation) {
  if (c.status === "fila") return "Na fila";
  if (c.status === "gerando") return "Criando";
  if (c.status === "erro") return "Não deu certo";
  return c.revision > 0 ? `Revisão ${c.revision}` : "Pronta";
}

function PromptBubble({ c }: { c: Creation }) {
  const { db } = useStore();
  const u = db.users.find((x) => x.id === c.createdBy);
  return (
    <div className="flex items-start gap-2.5">
      <Avatar user={u} size={26} />
      <div className="min-w-0">
        <p className="text-[12px] text-label-3">
          {u?.name ?? "Alguém"}
          {c.revision > 0 && <span className="ml-1.5 rounded-full bg-fill px-2 py-0.5 text-[11px] text-label-2">Revisão {c.revision} de {MAX_REVISIONS}</span>}
        </p>
        <p className="mt-0.5 text-[15px] leading-relaxed whitespace-pre-line">{c.prompt}</p>
        {c.baseSrc && (
          <span className="mt-1.5 inline-flex items-center gap-2 text-[12px] text-label-3">
            <Media src={c.baseSrc} className="size-8 rounded-[3px] object-cover" /> Foto de base anexada
          </span>
        )}
      </div>
    </div>
  );
}

function CreationItem({
  c,
  queuePos,
  isAgency,
  canDelete,
  onRetry,
  onCatalog,
  onIdea,
  onDelete,
}: {
  c: Creation;
  queuePos: number;
  isAgency: boolean;
  canDelete: boolean;
  onRetry: () => void;
  onCatalog: () => void;
  onIdea: () => void;
  onDelete: () => void;
}) {
  const ratio = sizeOf(c.size).ratio;
  return (
    <div className="space-y-3">
      <PromptBubble c={c} />
      <div className="pl-9">
        {c.status === "pronta" && c.src ? (
          <>
            <Media src={c.src} className={cn("w-full max-w-sm rounded-[4px] bg-fill object-cover", ratio)} />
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
          </>
        ) : c.status === "erro" ? (
          <div className="flex max-w-sm items-start gap-2.5 rounded-[4px] bg-fill p-3.5 text-[13.5px]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
            <div>
              <p className="font-medium">Não foi possível criar esta imagem.</p>
              <p className="mt-0.5 text-label-2">{isAgency ? c.error || "Erro no robô." : "A agência foi avisada. Você pode pedir de novo com outras palavras."}</p>
              {isAgency && (
                <div className="mt-2 flex gap-1">
                  <Button size="sm" variant="plain" onClick={onRetry}>
                    <RotateCcw /> Tentar de novo
                  </Button>
                  <Button size="sm" variant="plain" className="hover:text-danger" onClick={onDelete}>
                    <Trash2 /> Excluir
                  </Button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className={cn("flex w-full max-w-sm flex-col items-center justify-center gap-2 rounded-[4px] bg-fill px-6 text-center", ratio)}>
            <Loader2 className={cn("size-6 text-label-2", c.status === "gerando" && "animate-spin")} />
            <span className="text-[14px] font-medium">{c.status === "gerando" ? "Criando sua imagem..." : "Na fila"}</span>
            <span className="text-[12.5px] text-label-2">
              {c.status === "gerando" ? "Leva cerca de 1 minuto." : queuePos > 1 ? `${queuePos - 1} ${queuePos === 2 ? "pedido" : "pedidos"} na frente.` : "Você é o próximo."}{" "}
              Você recebe um aviso quando ficar pronta.
            </span>
            {isAgency && c.status === "gerando" && (
              <Button size="sm" variant="plain" onClick={onRetry} title="Se o robô foi fechado no meio, devolve para a fila">
                <RotateCcw /> Devolver para a fila
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
