"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ChevronLeft, Columns2, Eye, History, MapPin, MessageSquare, Upload } from "lucide-react";
import { toast } from "sonner";
import { mediaUrl, useNow, useStore } from "@/lib/store";
import { fmt } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Avatar, Button, Countdown, Empty, Field, inputCls, Media, Modal, PartBadge, Segmented, StatusPill } from "@/components/kit";
import { InstagramPreview, PostMeta } from "@/components/post";
import { PinViewer, type ShownPin } from "@/components/pin-viewer";
import type { AuditAction, MediaSrc, Part, Pin, Post } from "@/lib/types";

const ACTION_TEXT: Record<AuditAction, string> = {
  enviou_versao: "enviou a versão",
  aprovou_arte: "aprovou a arte",
  aprovou_legenda: "aprovou a legenda",
  ajuste_arte: "pediu ajuste na arte",
  ajuste_legenda: "pediu ajuste na legenda",
  comentou: "comentou",
  moveu: "moveu para",
  reagendou: "reagendou para",
};

export default function AprovacaoDetalhe() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, me, client, can, decide, addComment, resolveComment, switchClient, posts } = useStore();
  const now = useNow(30_000);
  const post = db.posts.find((p) => p.id === id);

  // Agência abrindo uma peça de outro cliente: troca o cliente ativo.
  useEffect(() => {
    if (post && me?.role === "agency" && client && post.clientId !== client.id) switchClient(post.clientId);
  }, [post, me, client, switchClient]);

  const [vn, setVn] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);
  const [compare, setCompare] = useState(false);
  const [preview, setPreview] = useState(false);
  const [pinMode, setPinMode] = useState(false);
  const [draft, setDraft] = useState<Pin | null>(null);
  const [text, setText] = useState("");
  const [part, setPart] = useState<Part>("arte");
  const [decision, setDecision] = useState<{ part: Part | "ambos"; kind: "aprovado" | "ajuste" } | null>(null);
  const [versionModal, setVersionModal] = useState(false);
  const [done, setDone] = useState(false);

  const allowed = post && me && (me.role === "agency" || me.clientId === post.clientId);
  if (!post || !allowed || !client) {
    return <Empty title="Peça não encontrada" text="Ela pode ter sido removida ou pertencer a outro cliente." action={<Link href="/aprovacoes"><Button>Voltar para Aprovações</Button></Link>} />;
  }

  const latestN = post.versions.length;
  const n = vn ?? latestN;
  const v = post.versions[n - 1];
  const isLatest = n === latestN;
  const tall = post.format === "reels" || post.format === "stories";
  const canDecide = can("post.approve") && isLatest && (post.status === "aguardando" || post.status === "ajuste" || post.status === "aprovado");
  const late = post.status === "aguardando" && post.deadline && new Date(post.deadline).getTime() < now;

  const pinned = post.comments.filter((c) => c.pin && c.version === n);
  const pins: ShownPin[] = pinned.map((c, i) => ({ ...c.pin!, n: i + 1, resolved: c.resolved, text: c.text }));
  const pinIndex = new Map(pinned.map((c, i) => [c.id, i + 1]));

  const user = (uid: string) => db.users.find((u) => u.id === uid);
  const nextPending = posts.find((p) => p.status === "aguardando" && p.id !== post.id);

  const sendComment = () => {
    if (!text.trim()) return;
    try {
      addComment(post.id, draft ? "arte" : part, text, draft ?? undefined);
      setText("");
      setDraft(null);
      setPinMode(false);
      toast.success("Comentário enviado");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <Link href="/aprovacoes" className="-ml-1 mb-4 inline-flex items-center gap-0.5 text-[14px] font-medium text-label-2 hover:text-label">
        <ChevronLeft className="size-5" /> Aprovações
      </Link>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-10">
        {/* Visualizador */}
        <div className="min-w-0">
          <div className="mb-4 xl:hidden">
            <h1 className="title-md">{post.title}</h1>
            <PostMeta post={post} className="mt-1" />
          </div>

          {compare && latestN > 1 ? (
            <div className="grid grid-cols-2 gap-3">
              {[latestN - 1, latestN].map((k) => (
                <div key={k}>
                  <p className="mb-2 text-[13px] font-medium text-label-2">{k === latestN ? `v${k}, atual` : `v${k}, anterior`}</p>
                  <PinViewer
                    images={post.versions[k - 1].images}
                    tall={tall}
                    slide={Math.min(slide, post.versions[k - 1].images.length - 1)}
                    setSlide={setSlide}
                    pins={post.comments.filter((c) => c.pin && c.version === k).map((c, i) => ({ ...c.pin!, n: i + 1, resolved: c.resolved, text: c.text }))}
                  />
                  <p className="mt-3 line-clamp-6 text-[13px] whitespace-pre-line text-label-2">{post.versions[k - 1].caption}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className={cn(tall && "mx-auto max-w-[420px]", !tall && "mx-auto max-w-[560px]")}>
              <PinViewer
                images={v.images}
                pins={pins}
                tall={tall}
                slide={Math.min(slide, v.images.length - 1)}
                setSlide={setSlide}
                picking={pinMode}
                draft={draft}
                onPick={(p) => setDraft(p)}
              />
            </div>
          )}

          <div className="mx-auto mt-4 flex max-w-[560px] flex-wrap items-center gap-2">
            {latestN > 1 && (
              <Segmented
                size="sm"
                value={String(n)}
                onChange={(x) => {
                  setVn(Number(x));
                  setCompare(false);
                  setSlide(0);
                }}
                options={post.versions.map((x) => ({ value: String(x.n), label: `v${x.n}` }))}
              />
            )}
            {latestN > 1 && (
              <Button size="sm" variant={compare ? "primary" : "secondary"} onClick={() => setCompare((c) => !c)}>
                <Columns2 /> Comparar
              </Button>
            )}
            <Button size="sm" onClick={() => setPreview(true)}>
              <Eye /> Prévia no feed
            </Button>
            {can("post.comment") && isLatest && !compare && (
              <Button
                size="sm"
                variant={pinMode ? "primary" : "secondary"}
                onClick={() => {
                  setPinMode((m) => !m);
                  setDraft(null);
                }}
              >
                <MapPin /> {pinMode ? "Cancelar marcação" : "Marcar ponto"}
              </Button>
            )}
          </div>

          {draft && (
            <div className="mx-auto mt-3 max-w-[560px] rounded-[4px] bg-surface p-3">
              <textarea
                autoFocus
                className={inputCls}
                rows={2}
                placeholder="O que precisa mudar neste ponto?"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <div className="mt-2 flex justify-end gap-2">
                <Button size="sm" onClick={() => setDraft(null)}>
                  Descartar
                </Button>
                <Button size="sm" variant="primary" disabled={!text.trim()} onClick={sendComment}>
                  Comentar no ponto
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Painel */}
        <div className="space-y-5">
          <div className="hidden xl:block">
            <h1 className="title-md">{post.title}</h1>
            <PostMeta post={post} className="mt-1" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={post.status} />
            {post.campaignId && <span className="text-[13px] text-label-2">Campanha {db.campaigns.find((c) => c.id === post.campaignId)?.name}</span>}
          </div>

          {post.deadline && post.status === "aguardando" && (
            <div
              className="rounded-[4px] px-4 py-3"
              style={{ background: late ? "color-mix(in oklab, var(--st-ajuste) 10%, transparent)" : "var(--fill)" }}
            >
              <p className="flex items-center gap-1.5 text-[14px] font-medium">
                {late && <AlertTriangle className="size-4 text-danger" />}
                {late ? <span className="text-danger">Este post pode atrasar</span> : "Prazo para aprovar"}
              </p>
              <p className="mt-0.5 text-[14px]">
                <Countdown iso={post.deadline} className="font-medium" /> <span className="text-label-2">(até {fmt.full(post.deadline)})</span>
              </p>
            </div>
          )}

          {!isLatest && (
            <p className="rounded-[4px] bg-fill px-4 py-3 text-[14px] text-label-2">
              Você está vendo a v{n}. As decisões valem para a versão atual (v{latestN}).
            </p>
          )}

          {/* Arte */}
          <section className="tile p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-semibold">Arte</h2>
              <PartBadge status={post.art} label="Arte" />
            </div>
            {canDecide && post.art !== "aprovado" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button onClick={() => setDecision({ part: "arte", kind: "ajuste" })}>Solicitar correção</Button>
                <Button variant="success" onClick={() => setDecision({ part: "arte", kind: "aprovado" })}>
                  Aprovar arte
                </Button>
              </div>
            )}
          </section>

          {/* Legenda */}
          <section className="tile p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-semibold">Legenda</h2>
              <PartBadge status={post.caption} label="Legenda" />
            </div>
            <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line">{v.caption || <span className="text-label-3">Sem legenda</span>}</p>
            {canDecide && post.caption !== "aprovado" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button onClick={() => setDecision({ part: "legenda", kind: "ajuste" })}>Solicitar correção</Button>
                <Button variant="success" onClick={() => setDecision({ part: "legenda", kind: "aprovado" })}>
                  Aprovar legenda
                </Button>
              </div>
            )}
          </section>

          {post.productIds.length > 0 && (
            <section className="tile p-4">
              <h2 className="text-[15px] font-semibold">Produtos marcados</h2>
              <div className="mt-2.5 space-y-2">
                {post.productIds.map((pid) => {
                  const pr = db.products.find((x) => x.id === pid);
                  if (!pr) return null;
                  return (
                    <div key={pid} className="flex items-center gap-3">
                      <Media src={pr.photos[0]} className="size-10 rounded-[3px] object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{pr.name}</p>
                        <p className="text-[12px] text-label-2">
                          {pr.sku}, {pr.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Comentários */}
          <section className="tile p-4">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold">
              <MessageSquare className="size-4 text-label-2" /> Comentários
            </h2>
            <div className="mt-3 space-y-4">
              {post.comments.length === 0 && <p className="text-[14px] text-label-2">Nenhum comentário ainda.</p>}
              {post.comments.map((c) => {
                const u = user(c.userId);
                const pinN = pinIndex.get(c.id);
                return (
                  <div key={c.id} className={cn("flex gap-2.5", c.resolved && "opacity-55")}>
                    <Avatar user={u} size={28} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px]">
                        <span className="font-medium">{u?.name}</span>{" "}
                        <span className="text-label-2">
                          na {c.part}, v{c.version}, {fmt.dayMonth(c.createdAt)} {fmt.time(c.createdAt)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[14px]">
                        {c.pin && (
                          <button
                            onClick={() => {
                              setVn(c.version);
                              setSlide(c.pin!.slide);
                              setCompare(false);
                            }}
                            className="mr-1.5 inline-grid size-5 place-items-center rounded-full bg-danger align-[-3px] text-[11px] font-semibold text-white"
                            aria-label="Ver ponto na imagem"
                          >
                            {c.version === n ? pinN : <MapPin className="size-3" />}
                          </button>
                        )}
                        {c.text}
                      </p>
                      {can("post.edit") && (
                        <button className="mt-1 text-[12px] text-brand" onClick={() => resolveComment(post.id, c.id)}>
                          {c.resolved ? "Reabrir" : "Marcar como resolvido"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {can("post.comment") && !draft && (
              <div className="mt-4 border-t border-hairline pt-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-[13px] text-label-2">Sobre</span>
                  <Segmented size="sm" value={part} onChange={setPart} options={[{ value: "arte", label: "Arte" }, { value: "legenda", label: "Legenda" }]} />
                </div>
                <textarea className={inputCls} rows={2} placeholder="Escreva um comentário" value={text} onChange={(e) => setText(e.target.value)} />
                <div className="mt-2 flex justify-end">
                  <Button size="sm" variant="primary" disabled={!text.trim()} onClick={sendComment}>
                    Comentar
                  </Button>
                </div>
              </div>
            )}
          </section>

          {can("post.edit") && <AgencyTools post={post} onNewVersion={() => setVersionModal(true)} />}

          {/* Auditoria */}
          <section className="tile p-4">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold">
              <History className="size-4 text-label-2" /> Registro
            </h2>
            <ol className="mt-3 space-y-2.5">
              {[...post.audit].reverse().map((a) => (
                <li key={a.id} className="text-[13px] leading-snug">
                  <span className="font-medium">{user(a.userId)?.name}</span> {ACTION_TEXT[a.action]}{" "}
                  {a.action === "moveu" || a.action === "reagendou" ? a.comment : `v${a.version}`}
                  <span className="text-label-2">
                    , {fmt.full(a.at)}
                    {a.via === "link" ? ", pelo link rápido" : ""}
                  </span>
                  {a.comment && a.action !== "moveu" && a.action !== "reagendou" && <span className="mt-0.5 block text-label-2">“{a.comment}”</span>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {/* Barra de ação no celular */}
      {canDecide && (post.art !== "aprovado" || post.caption !== "aprovado") && (
        <div className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-20 border-t border-hairline bg-canvas/95 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="mx-auto grid max-w-lg grid-cols-2 gap-2">
            <Button size="lg" onClick={() => setDecision({ part: post.art !== "aprovado" ? "arte" : "legenda", kind: "ajuste" })}>
              Pedir ajuste
            </Button>
            <Button size="lg" variant="success" onClick={() => setDecision({ part: "ambos", kind: "aprovado" })}>
              Aprovar tudo
            </Button>
          </div>
        </div>
      )}
      {canDecide && <div className="h-20 lg:hidden" />}

      <InstagramPreview post={post} client={client} version={n} open={preview} onClose={() => setPreview(false)} />

      {decision && (
        <DecisionModal
          post={post}
          part={decision.part}
          kind={decision.kind}
          onClose={() => setDecision(null)}
          onDone={(approvedAll) => {
            setDecision(null);
            if (approvedAll) setDone(true);
          }}
          decide={decide}
        />
      )}

      {versionModal && <NewVersionModal post={post} onClose={() => setVersionModal(false)} />}

      <AnimatePresence>
        {done && (
          <motion.div className="fixed inset-0 z-50 grid place-items-center bg-canvas/95 px-6 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="text-center">
              <svg viewBox="0 0 52 52" className="mx-auto size-24">
                <motion.circle cx="26" cy="26" r="24" fill="none" stroke="var(--st-aprovado)" strokeWidth="2.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />
                <motion.path d="M15 27 l7 7 l15 -16" fill="none" stroke="var(--st-aprovado)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.4, duration: 0.35 }} />
              </svg>
              <h2 className="title-xl mt-5">Aprovado</h2>
              <p className="mt-2 text-label-2">A equipe já foi avisada e vai agendar o post.</p>
              <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
                {nextPending ? (
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => {
                      setDone(false);
                      setVn(null);
                      setSlide(0);
                      router.push(`/aprovacoes/${nextPending.id}`);
                    }}
                  >
                    Próxima peça
                  </Button>
                ) : null}
                <Button size="lg" onClick={() => router.push("/aprovacoes")}>
                  Voltar para a fila
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function DecisionModal({
  post,
  part,
  kind,
  onClose,
  onDone,
  decide,
}: {
  post: Post;
  part: Part | "ambos";
  kind: "aprovado" | "ajuste";
  onClose: () => void;
  onDone: (approvedAll: boolean) => void;
  decide: ReturnType<typeof useStore>["decide"];
}) {
  const [comment, setComment] = useState("");
  const [target, setTarget] = useState<Part>(part === "legenda" ? "legenda" : "arte");
  const [pin, setPin] = useState<Pin | null>(null);
  const [slide, setSlide] = useState(0);
  const v = post.versions[post.versions.length - 1];
  const tall = post.format === "reels" || post.format === "stories";
  const isAjuste = kind === "ajuste";

  const submit = () => {
    try {
      if (isAjuste) {
        decide(post.id, target, "ajuste", comment, target === "arte" ? pin ?? undefined : undefined);
        toast("Ajuste solicitado", { description: "A equipe recebeu seu comentário." });
        onDone(false);
      } else {
        const parts: Part[] = part === "ambos" ? (["arte", "legenda"] as Part[]).filter((p) => (p === "arte" ? post.art : post.caption) !== "aprovado") : [part];
        parts.forEach((p, i) => decide(post.id, p, "aprovado", i === 0 ? comment || undefined : undefined));
        const willBeAll =
          (parts.includes("arte") || post.art === "aprovado") && (parts.includes("legenda") || post.caption === "aprovado");
        if (!willBeAll) toast.success(part === "arte" ? "Arte aprovada" : "Legenda aprovada");
        onDone(willBeAll);
      }
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const title = isAjuste ? "Solicitar correção" : part === "ambos" ? "Aprovar arte e legenda" : part === "arte" ? "Aprovar arte" : "Aprovar legenda";

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      size={isAjuste && target === "arte" ? "md" : "sm"}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant={isAjuste ? "primary" : "success"} disabled={isAjuste && !comment.trim()} onClick={submit}>
            {isAjuste ? "Enviar pedido de ajuste" : "Aprovar"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {isAjuste && (
          <Segmented
            className="w-full"
            value={target}
            onChange={(t) => {
              setTarget(t);
              setPin(null);
            }}
            options={[
              { value: "arte", label: "Na arte" },
              { value: "legenda", label: "Na legenda" },
            ]}
          />
        )}
        {isAjuste && target === "arte" && (
          <div className={cn("mx-auto", tall ? "max-w-[220px]" : "max-w-[300px]")}>
            <PinViewer images={v.images} tall={tall} slide={slide} setSlide={setSlide} picking draft={pin} onPick={setPin} />
          </div>
        )}
        {isAjuste && target === "legenda" && <p className="rounded-[4px] bg-fill p-3 text-[14px] whitespace-pre-line">{v.caption}</p>}
        <Field label={isAjuste ? "O que precisa mudar?" : "Comentário (opcional)"}>
          <textarea
            autoFocus={!isAjuste || target === "legenda"}
            className={inputCls}
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={isAjuste ? (target === "arte" ? "Ex.: suavizar o brilho do anel" : "Ex.: incluir parcelamento em 10x") : "Ficou ótimo!"}
          />
        </Field>
      </div>
    </Modal>
  );
}

function AgencyTools({ post, onNewVersion }: { post: Post; onNewVersion: () => void }) {
  const { db, setDeadline, linkProducts } = useStore();
  const [editingProducts, setEditingProducts] = useState(false);
  const local = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().slice(0, 16);
  };
  const products = db.products.filter((p) => p.clientId === post.clientId);
  return (
    <section className="tile p-4">
      <h2 className="text-[15px] font-semibold">Ferramentas da agência</h2>
      <div className="mt-3 space-y-4">
        <Button variant="primary" className="w-full" onClick={onNewVersion}>
          <Upload /> Enviar nova versão
        </Button>
        <Field label="Prazo de aprovação">
          <input
            type="datetime-local"
            className={inputCls}
            value={local(post.deadline)}
            onChange={(e) => e.target.value && setDeadline(post.id, new Date(e.target.value).toISOString())}
          />
        </Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-medium text-label-2">Produtos vinculados</span>
            <button className="text-[13px] text-brand" onClick={() => setEditingProducts((e) => !e)}>
              {editingProducts ? "Concluir" : "Editar"}
            </button>
          </div>
          {editingProducts ? (
            <div className="flex flex-wrap gap-1.5">
              {products.map((p) => {
                const on = post.productIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => linkProducts(post.id, on ? post.productIds.filter((x) => x !== p.id) : [...post.productIds, p.id])}
                    className={cn("rounded-full px-3 py-1 text-[13px]", on ? "bg-ink text-on-ink" : "bg-fill")}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[14px] text-label-2">{post.productIds.length ? `${post.productIds.length} produto(s), prontos para as tags do Instagram Shopping.` : "Nenhum produto vinculado."}</p>
          )}
        </div>
      </div>
    </section>
  );
}

function NewVersionModal({ post, onClose }: { post: Post; onClose: () => void }) {
  const { newVersion } = useStore();
  const last = post.versions[post.versions.length - 1];
  const [caption, setCaption] = useState(last.caption);
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [generate, setGenerate] = useState(false);
  const previews = files.map((f) => mediaUrl(f)!);

  const submit = () => {
    const images: MediaSrc[] = files.map((f) => f as Blob);
    newVersion(post.id, { caption, newArt: generate, images: images.length ? images : undefined, note: note.trim() || undefined });
    toast.success(`v${post.versions.length + 1} enviada ao cliente`, { description: "O cliente foi avisado por e-mail e WhatsApp." });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Enviar v${post.versions.length + 1}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={submit}>
            Enviar para aprovação
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Arte" hint="Envie as imagens finais. Sem arquivos, a arte atual é mantida.">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[4px] border border-dashed border-label-3 px-4 py-6 text-center text-[14px] text-label-2 hover:bg-fill">
            <Upload className="size-5" />
            {files.length ? `${files.length} arquivo(s) selecionado(s)` : "Escolher imagens"}
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>
          {previews.length > 0 && (
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {previews.map((u) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={u} src={u} alt="" className="h-20 rounded-[3px]" />
              ))}
            </div>
          )}
          {!files.length && (
            <label className="mt-2 flex items-center gap-2 text-[13px] text-label-2">
              <input type="checkbox" checked={generate} onChange={(e) => setGenerate(e.target.checked)} />
              Gerar uma arte de exemplo diferente (demonstração)
            </label>
          )}
        </Field>
        <Field label="Legenda">
          <textarea className={inputCls} rows={6} value={caption} onChange={(e) => setCaption(e.target.value)} />
        </Field>
        <Field label="Nota para o cliente (opcional)">
          <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Suavizamos o brilho e trocamos o texto." />
        </Field>
      </div>
    </Modal>
  );
}
