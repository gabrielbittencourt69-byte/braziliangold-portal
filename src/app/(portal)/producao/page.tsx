"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarClock, Plus } from "lucide-react";
import { toast } from "sonner";
import { useNow, useStore } from "@/lib/store";
import { COLUMNS, FORMATS, NETWORKS } from "@/lib/meta";
import { fmt, addDays } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { AgencyOnly } from "@/components/shell";
import { Avatar, Button, Field, inputCls, Modal, NetworkGlyph, PageHeader, StatusPill } from "@/components/kit";
import { FilterSelect } from "@/components/filter-select";
import { PostThumb } from "@/components/post";
import type { Format, KanbanColumn, Network, Post } from "@/lib/types";

export default function ProducaoPage() {
  return (
    <AgencyOnly>
      <Kanban />
    </AgencyOnly>
  );
}

function Kanban() {
  const { db, client, moveCard } = useStore();
  const [clientF, setClientF] = useState<string>(client?.id ?? "");
  const [assignee, setAssignee] = useState<string>("");
  const [over, setOver] = useState<KanbanColumn | null>(null);
  const [creating, setCreating] = useState(false);
  const team = db.users.filter((u) => u.role === "agency");

  const cards = useMemo(
    () => db.posts.filter((p) => (!clientF || p.clientId === clientF) && (!assignee || p.assigneeId === assignee)).sort((a, b) => a.date.localeCompare(b.date)),
    [db.posts, clientF, assignee]
  );

  const move = (p: Post, col: KanbanColumn) => {
    if (p.column === col) return;
    try {
      moveCard(p.id, col);
      const cl = db.clients.find((c) => c.id === p.clientId);
      if (col === "aprovacao") toast.success(`Enviado para aprovação de ${cl?.name}`, { description: "Aviso enviado por e-mail, WhatsApp e no portal." });
      else toast(`Movido para ${COLUMNS.find((c) => c.id === col)?.label}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader
        title="Produção"
        subtitle="Arraste os cards entre as etapas. Ao chegar em Aprovação do cliente, a peça entra na fila dele e ele é avisado."
        actions={
          <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
            <Plus /> Novo card
          </Button>
        }
      />
      <div className="mb-5 flex flex-wrap gap-2">
        <FilterSelect label="Cliente" value={clientF} onChange={setClientF} options={db.clients.map((c) => ({ value: c.id, label: c.name }))} />
        <FilterSelect label="Responsável" value={assignee} onChange={setAssignee} options={team.map((u) => ({ value: u.id, label: u.name }))} />
      </div>

      <div className="scrollbar-none -mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <div className="flex gap-3">
          {COLUMNS.map((col) => {
            const list = cards.filter((c) => c.column === col.id);
            return (
              <section
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(col.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(null);
                  const p = db.posts.find((x) => x.id === e.dataTransfer.getData("text/post"));
                  if (p) move(p, col.id);
                }}
                className={cn("flex w-[272px] shrink-0 flex-col rounded-[4px] bg-fill/60 p-2 transition-colors", over === col.id && "bg-brand-soft ring-2 ring-brand/40", col.id === "aprovacao" && "bg-[color-mix(in_oklab,var(--st-aguardando)_8%,transparent)]")}
                aria-label={col.label}
              >
                <header className="flex items-center justify-between px-2 pt-1 pb-2">
                  <h2 className="text-[14px] font-semibold">{col.label}</h2>
                  <span className="text-[13px] text-label-2 tabular-nums">{list.length}</span>
                </header>
                <div className="flex min-h-[120px] flex-col gap-2">
                  {list.map((p) => (
                    <Card key={p.id} post={p} showClient={!clientF} onMove={(c) => move(p, c)} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {creating && <NewCardModal defaultClient={clientF || client?.id || db.clients[0].id} onClose={() => setCreating(false)} />}
    </>
  );
}

function Card({ post, showClient, onMove }: { post: Post; showClient: boolean; onMove: (c: KanbanColumn) => void }) {
  const { db } = useStore();
  const now = useNow(60_000);
  const assignee = db.users.find((u) => u.id === post.assigneeId);
  const cl = db.clients.find((c) => c.id === post.clientId);
  const late = post.deadline && post.status === "aguardando" && new Date(post.deadline).getTime() < now;
  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/post", post.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className="cursor-grab rounded-[4px] bg-surface p-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.05)] active:cursor-grabbing"
    >
      <div className="flex gap-2.5">
        <PostThumb post={post} className="h-[60px] w-12 shrink-0 rounded-[3px]" />
        <div className="min-w-0 flex-1">
          {showClient && (
            <p className="mb-0.5 flex items-center gap-1 text-[11px] font-medium" style={{ color: cl?.brandColor }}>
              <span className="size-1.5 rounded-full" style={{ background: cl?.brandColor }} />
              {cl?.name}
            </p>
          )}
          <Link href={`/aprovacoes/${post.id}`} className="line-clamp-2 text-[14px] leading-snug font-medium hover:underline" draggable={false}>
            {post.title}
          </Link>
          <p className="mt-1 flex items-center gap-1 text-[12px] text-label-2">
            <NetworkGlyph network={post.network} className="size-3" />
            {FORMATS[post.format].label}
          </p>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Avatar user={assignee} size={22} />
        <span className={cn("flex items-center gap-1 text-[12px]", late ? "text-danger" : "text-label-2")}>
          <CalendarClock className="size-3.5" />
          {fmt.dayMonth(post.date)}, {fmt.time(post.date)}
        </span>
        {(post.status === "ajuste" || post.status === "aprovado") && <StatusPill status={post.status} className="ml-auto px-2 text-[11px]" />}
      </div>
      {/* Alternativa ao arrastar (celular e teclado) */}
      <select
        aria-label={`Mover ${post.title}`}
        className="mt-2 w-full rounded-[3px] bg-fill px-2 py-1 text-[12px] text-label-2 outline-none lg:hidden"
        value={post.column}
        onChange={(e) => onMove(e.target.value as KanbanColumn)}
      >
        {COLUMNS.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
    </article>
  );
}

function NewCardModal({ defaultClient, onClose }: { defaultClient: string; onClose: () => void }) {
  const { db, createPost, me } = useStore();
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState(defaultClient);
  const [network, setNetwork] = useState<Network>("instagram");
  const [format, setFormat] = useState<Format>("imagem");
  const [assigneeId, setAssigneeId] = useState(me?.id ?? "u-admin");
  const [column, setColumn] = useState<KanbanColumn>("ideia");
  const [date, setDate] = useState(() => {
    const d = addDays(new Date(), 7);
    d.setHours(12, 0, 0, 0);
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().slice(0, 16);
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Novo card"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            disabled={!title.trim()}
            onClick={() => {
              createPost({ title: title.trim(), clientId, network, format, assigneeId, date: new Date(date).toISOString(), column });
              toast.success("Card criado");
              onClose();
            }}
          >
            Criar card
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Título" className="sm:col-span-2">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Reels: lançamento Coleção Aurora" autoFocus />
        </Field>
        <Field label="Cliente">
          <select className={inputCls} value={clientId} onChange={(e) => setClientId(e.target.value)}>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Responsável">
          <select className={inputCls} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            {db.users
              .filter((u) => u.role === "agency")
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Rede">
          <select className={inputCls} value={network} onChange={(e) => setNetwork(e.target.value as Network)}>
            {(Object.keys(NETWORKS) as Network[]).map((n) => (
              <option key={n} value={n}>
                {NETWORKS[n]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Formato">
          <select className={inputCls} value={format} onChange={(e) => setFormat(e.target.value as Format)}>
            {(Object.keys(FORMATS) as Format[]).map((f) => (
              <option key={f} value={f}>
                {FORMATS[f].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Publicação">
          <input type="datetime-local" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Etapa">
          <select className={inputCls} value={column} onChange={(e) => setColumn(e.target.value as KanbanColumn)}>
            {COLUMNS.filter((c) => ["ideia", "roteiro", "design", "revisao"].includes(c.id)).map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  );
}
