"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, ArrowUpRight, CalendarDays, ExternalLink, ImagePlus, Lightbulb, Link2, Plus, Search, SquareKanban, Trash2, Aperture, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { fmt, parseYmd } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Avatar, Button, Chip, Empty, Field, inputCls, Media, Modal, PageHeader, Segmented } from "@/components/kit";
import { FilterSelect } from "@/components/filter-select";
import type { Idea, IdeaKind, IdeaStatus } from "@/lib/types";

type Tab = "todas" | IdeaKind;
type Who = "" | "cliente" | "agencia";

const STATUS_LABEL: Record<IdeaStatus, string> = { nova: "Nova", producao: "Em produção", arquivada: "Arquivada" };

export default function IdeiasPage() {
  const { db, client, me, can } = useStore();
  const [tab, setTab] = useState<Tab>("todas");
  const [who, setWho] = useState<Who>("");
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState<IdeaKind | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const all = useMemo(() => db.ideas.filter((i) => i.clientId === client?.id), [db.ideas, client?.id]);
  const roleOf = (userId: string) => db.users.find((u) => u.id === userId)?.role;

  if (!client || !me) return null;
  const isAgency = me.role === "agency";
  const archived = all.filter((i) => i.status === "arquivada").length;
  const list = all.filter((i) => {
    if (!showArchived && i.status === "arquivada") return false;
    if (tab !== "todas" && i.kind !== tab) return false;
    if (who === "cliente" && roleOf(i.createdBy) !== "client") return false;
    if (who === "agencia" && roleOf(i.createdBy) !== "agency") return false;
    const q = query.trim().toLowerCase();
    return !q || `${i.title} ${i.note} ${i.url ?? ""}`.toLowerCase().includes(q);
  });
  const open = all.find((i) => i.id === openId) ?? null;
  const fresh = all.filter((i) => i.status === "nova").length;

  return (
    <>
      <PageHeader
        title="Ideias e Referências"
        subtitle={
          isAgency
            ? `Pautas e inspirações de ${client.name} e da equipe. Leve as boas para a Produção com um toque.`
            : "Sugira pautas e guarde inspirações: posts, perfis, fotos e prints. A agência vê tudo na hora."
        }
        actions={
          can("ideas.create") && (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setAdding("referencia")}>
                <ImagePlus /> Referência
              </Button>
              <Button size="sm" variant="primary" onClick={() => setAdding("ideia")}>
                <Plus /> Ideia
              </Button>
            </div>
          )
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "todas", label: "Tudo" },
            { value: "ideia", label: "Ideias" },
            { value: "referencia", label: "Referências" },
          ]}
        />
        <label className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-label-3" />
          <input className={cn(inputCls, "h-9 bg-surface py-0 pl-9")} placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <FilterSelect
          label="Enviado por"
          value={who}
          onChange={setWho}
          options={[
            { value: "cliente", label: client.name },
            { value: "agencia", label: "Agência" },
          ]}
        />
        <span className="ml-auto flex items-center gap-3 text-[13px] text-label-2">
          {fresh > 0 && <span>{fresh === 1 ? "1 nova" : `${fresh} novas`}</span>}
          {archived > 0 && (
            <button onClick={() => setShowArchived((v) => !v)} className="inline-flex items-center gap-1.5 hover:text-label">
              <Archive className="size-3.5" /> {showArchived ? "Esconder arquivadas" : `Ver arquivadas (${archived})`}
            </button>
          )}
        </span>
      </div>

      {list.length === 0 ? (
        <div className="tile">
          <Empty
            icon={<Lightbulb />}
            title={all.length ? "Nada encontrado" : "Nenhuma ideia ainda"}
            text={all.length ? "Tente outro filtro ou busca." : "Comece com uma pauta que você gostaria de ver no perfil ou um post que te inspirou."}
            action={
              !all.length &&
              can("ideas.create") && (
                <Button variant="primary" onClick={() => setAdding("ideia")}>
                  <Plus /> Sugerir a primeira ideia
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {list.map((i) => (
            <IdeaCard key={i.id} idea={i} onOpen={() => setOpenId(i.id)} />
          ))}
        </div>
      )}

      {adding && <AddIdea kind={adding} onClose={() => setAdding(null)} />}
      {open && <IdeaDetail idea={open} onClose={() => setOpenId(null)} />}
    </>
  );
}

function Author({ userId }: { userId: string }) {
  const { db, client } = useStore();
  const u = db.users.find((x) => x.id === userId);
  return (
    <span className="flex min-w-0 items-center gap-2 text-[12.5px] text-label-2">
      <Avatar user={u} size={20} />
      <span className="truncate">{u ? (u.role === "agency" ? `${u.name.split(" ")[0]} · Agência` : `${u.name.split(" ")[0]} · ${client?.name ?? ""}`) : "Alguém"}</span>
    </span>
  );
}

function StatusChip({ status }: { status: IdeaStatus }) {
  if (status === "nova") return <Chip tone="lime">Nova</Chip>;
  return <Chip>{STATUS_LABEL[status]}</Chip>;
}

function IdeaCard({ idea, onOpen }: { idea: Idea; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className={cn("group mb-4 block w-full break-inside-avoid overflow-hidden tile text-left transition-colors hover:bg-fill/40", idea.status === "arquivada" && "opacity-60")}>
      {idea.src && <Media src={idea.src} className="max-h-[420px] w-full object-cover" />}
      {!idea.src && idea.url && (
        <span className="flex items-center gap-2 border-b border-hairline px-4 py-3 text-[12.5px] text-label-2">
          <Link2 className="size-3.5 shrink-0" />
          <span className="truncate">{idea.url.replace(/^https?:\/\/(www\.)?/, "")}</span>
        </span>
      )}
      <div className="space-y-2.5 p-4">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] tracking-[0.1em] text-label-3 uppercase">{idea.kind === "ideia" ? "Ideia" : "Referência"}</span>
          <span className="ml-auto">
            <StatusChip status={idea.status} />
          </span>
        </div>
        <p className="text-[16px] leading-snug font-medium">{idea.title}</p>
        {idea.note && <p className="line-clamp-4 text-[14px] leading-relaxed text-label-2">{idea.note}</p>}
        {idea.date && (
          <p className="inline-flex items-center gap-1.5 text-[12.5px] text-label-2">
            <CalendarDays className="size-3.5" /> Para {fmt.dayMonth(parseYmd(idea.date))}
          </p>
        )}
        <div className="flex items-center justify-between gap-2 pt-1">
          <Author userId={idea.createdBy} />
          <span className="shrink-0 text-[12px] text-label-3">{fmt.dayMonth(idea.createdAt)}</span>
        </div>
      </div>
    </button>
  );
}

function IdeaDetail({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const { me, can, ideaToProduction, setIdeaStatus, removeIdea } = useStore();
  const manage = can("ideas.manage");
  const canDelete = manage || idea.createdBy === me?.id;
  const run = (fn: () => void, ok: string) => {
    try {
      fn();
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    }
  };

  return (
    <Modal open onClose={onClose} title={idea.kind === "ideia" ? "Ideia" : "Referência"} size={idea.src ? "lg" : "md"}>
      <div className={cn("grid gap-6", idea.src && "sm:grid-cols-[minmax(0,1fr)_280px]")}>
        {idea.src && <Media src={idea.src} className="max-h-[70dvh] w-full rounded-[4px] bg-black object-contain" />}
        <div className="space-y-4 text-[14.5px]">
          <div className="flex items-start gap-3">
            <h3 className="flex-1 text-[20px] leading-tight font-semibold tracking-tight">{idea.title}</h3>
            <StatusChip status={idea.status} />
          </div>
          {idea.note && <p className="leading-relaxed whitespace-pre-line text-label-2">{idea.note}</p>}
          {idea.url && (
            <a href={idea.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-[4px] bg-fill px-3.5 py-3 text-[13.5px] hover:bg-fill-2">
              <ExternalLink className="size-4 shrink-0" />
              <span className="truncate">{idea.url.replace(/^https?:\/\/(www\.)?/, "")}</span>
            </a>
          )}
          {idea.date && (
            <p className="inline-flex items-center gap-1.5 text-label-2">
              <CalendarDays className="size-4" /> Sugestão de data: {fmt.long(parseYmd(idea.date))}
            </p>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-hairline pt-4">
            <Author userId={idea.createdBy} />
            <span className="text-[12.5px] text-label-3">{fmt.full(idea.createdAt)}</span>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <Link href={`/imageframe?ideia=${idea.id}`} className="block">
              <Button variant="secondary" className="w-full">
                <Aperture /> Abrir no ImageFrame
              </Button>
            </Link>
            {idea.postId ? (
              <Link href={`/aprovacoes/${idea.postId}`} className="block">
                <Button variant="secondary" className="w-full">
                  <ArrowUpRight /> Ver o post criado
                </Button>
              </Link>
            ) : (
              manage &&
              idea.status !== "arquivada" && (
                <Button variant="primary" onClick={() => run(() => ideaToProduction(idea.id), "Card criado na coluna Ideia da Produção. O cliente foi avisado.")}>
                  <SquareKanban /> Levar para a Produção
                </Button>
              )
            )}
            {manage && !idea.postId && (
              <Button
                variant="plain"
                onClick={() =>
                  run(() => setIdeaStatus(idea.id, idea.status === "arquivada" ? "nova" : "arquivada"), idea.status === "arquivada" ? "Ideia de volta para a lista." : "Ideia arquivada.")
                }
              >
                {idea.status === "arquivada" ? (
                  <>
                    <ArchiveRestore /> Desarquivar
                  </>
                ) : (
                  <>
                    <Archive /> Arquivar
                  </>
                )}
              </Button>
            )}
            {canDelete && (
              <Button
                variant="plain"
                className="text-danger hover:bg-danger/10"
                onClick={() => {
                  run(() => removeIdea(idea.id), "Removido.");
                  onClose();
                }}
              >
                <Trash2 /> Excluir
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function AddIdea({ kind: initial, onClose }: { kind: IdeaKind; onClose: () => void }) {
  const { addIdea } = useStore();
  const [kind, setKind] = useState<IdeaKind>(initial);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [url, setUrl] = useState("");
  const [date, setDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (f?: File | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Escolha uma imagem (foto ou print).");
    if (f.size > 15 * 1024 * 1024) return setError("Imagem muito grande (máximo 15 MB).");
    setError("");
    setFile(f);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(f);
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    let u = url.trim();
    if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`;
    if (t.length < 2) return setError("Dê um título curto.");
    if (kind === "referencia" && !u && !file) return setError("Cole um link ou envie uma imagem.");
    try {
      addIdea({
        kind,
        title: t.slice(0, 160),
        note: note.trim().slice(0, 2000),
        url: kind === "referencia" && u ? u : undefined,
        src: kind === "referencia" && file ? file : undefined,
        date: kind === "ideia" && date ? date : undefined,
      });
      toast.success(kind === "ideia" ? "Ideia enviada." : "Referência salva.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={kind === "ideia" ? "Nova ideia" : "Nova referência"}
      size="sm"
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="nova-ideia">
            {kind === "ideia" ? "Enviar ideia" : "Salvar referência"}
          </Button>
        </>
      }
    >
      <form id="nova-ideia" onSubmit={submit} className="space-y-5">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "ideia", label: "Ideia de pauta" },
            { value: "referencia", label: "Referência" },
          ]}
        />
        <Field label={kind === "ideia" ? "Qual é a ideia?" : "Título"}>
          <input
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            autoFocus
            placeholder={kind === "ideia" ? "Ex.: Reels mostrando o ateliê" : "Ex.: Post com fundo verde"}
          />
        </Field>
        {kind === "referencia" && (
          <>
            <Field label="Link (post, perfil ou site)">
              <input className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="instagram.com/p/..." spellCheck={false} autoCapitalize="none" />
            </Field>
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-[0.1em] text-label-2 uppercase">Imagem (opcional)</p>
              {preview ? (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt="" className="max-h-56 w-full rounded-[4px] bg-fill object-contain" />
                  <button
                    type="button"
                    aria-label="Tirar imagem"
                    onClick={() => {
                      setFile(null);
                      setPreview(null);
                    }}
                    className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    pick(e.dataTransfer.files[0]);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-[4px] border-2 border-dashed border-hairline px-4 py-6 text-[14px] text-label-2 hover:border-label-3 hover:text-label"
                >
                  <ImagePlus className="size-4" /> Enviar foto ou print
                </button>
              )}
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  pick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          </>
        )}
        <Field label={kind === "ideia" ? "Detalhes (opcional)" : "Por que você gostou? (opcional)"}>
          <textarea
            className={cn(inputCls, "min-h-24 resize-y")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            placeholder={kind === "ideia" ? "Produto, promoção, público, formato..." : "A luz, as cores, o texto, o formato..."}
          />
        </Field>
        {kind === "ideia" && (
          <Field label="Data sugerida (opcional)">
            <input className={inputCls} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        )}
        {error && (
          <p className="text-[13.5px] text-danger" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
