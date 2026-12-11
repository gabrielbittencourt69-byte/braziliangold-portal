"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Flag, Gift, Plus, Sparkle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { STATUS, STATUS_ORDER } from "@/lib/meta";
import { addDays, capitalize, commemorativeDates, fmt, parseYmd, sameDay, startOfDay, startOfWeek, usFederalHolidays, usesUsHolidays, ymd } from "@/lib/dates";
import { Button, Empty, Field, IconButton, inputCls, Modal, PageHeader, Segmented, StatusDot, StatusPill } from "@/components/kit";
import { FeedMock, PostMeta, PostThumb } from "@/components/post";
import { cn } from "@/lib/utils";
import type { Post, SpecialDate } from "@/lib/types";

type View = "mes" | "semana" | "lista";
const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default function CalendarioPage() {
  const { posts, db, client, can, reschedule, addSpecialDate, removeSpecialDate } = useStore();
  const [view, setView] = useState<View>("mes");
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [selected, setSelected] = useState<Date>(() => startOfDay(new Date()));
  const [open, setOpen] = useState<Post | null>(null);
  const [adding, setAdding] = useState(false);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const canDrag = can("post.reschedule");

  const specials = useMemo(() => {
    const y = cursor.getFullYear();
    const years = [y - 1, y, y + 1];
    const us = usesUsHolidays(client) ? years.flatMap(usFederalHolidays) : [];
    return [...us, ...years.flatMap(commemorativeDates), ...db.specialDates.filter((s) => s.clientId === client?.id)];
  }, [cursor, db.specialDates, client]);

  const byDay = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of [...posts].sort((a, b) => a.date.localeCompare(b.date))) {
      const k = ymd(new Date(p.date));
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return m;
  }, [posts]);
  const specialsByDay = useMemo(() => {
    const m = new Map<string, SpecialDate[]>();
    for (const s of specials) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return m;
  }, [specials]);

  const move = (dir: number) => {
    const d = new Date(cursor);
    if (view === "semana") d.setDate(d.getDate() + 7 * dir);
    else d.setMonth(d.getMonth() + dir, 1);
    setCursor(d);
  };

  const onDrop = (e: React.DragEvent, day: Date) => {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData("text/post");
    const p = posts.find((x) => x.id === id);
    if (!p) return;
    const old = new Date(p.date);
    if (sameDay(old, day)) return;
    const nd = new Date(day);
    nd.setHours(old.getHours(), old.getMinutes(), 0, 0);
    try {
      reschedule(id, nd.toISOString());
      toast.success(`“${p.title}” foi para ${fmt.weekdayDay(nd)}`);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const dropProps = (day: Date) =>
    canDrag
      ? {
          onDragOver: (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(ymd(day));
          },
          onDragLeave: () => setDragOver(null),
          onDrop: (e: React.DragEvent) => onDrop(e, day),
        }
      : {};

  // ----- Mês -----
  const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const gridStart = startOfWeek(monthStart);
  const monthDays = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weeksNeeded = Math.ceil((((monthStart.getDay() + 6) % 7) + new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) / 7);
  const today = startOfDay(new Date());

  const selectedPosts = byDay.get(ymd(selected)) ?? [];
  const selectedSpecials = specialsByDay.get(ymd(selected)) ?? [];

  // ----- Semana -----
  const weekStart = startOfWeek(cursor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  // ----- Lista -----
  const listDays = useMemo(() => {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const out: { d: Date; posts: Post[]; specials: SpecialDate[] }[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const k = ymd(d);
      const ps = byDay.get(k) ?? [];
      const ss = specialsByDay.get(k) ?? [];
      if (ps.length || ss.length) out.push({ d, posts: ps, specials: ss });
    }
    return out;
  }, [cursor, byDay, specialsByDay]);

  const title = view === "semana" ? `${fmt.dayMonth(weekDays[0])} a ${fmt.dayMonth(weekDays[6])}` : capitalize(fmt.month(cursor));

  return (
    <>
      <PageHeader
        title="Calendário"
        subtitle={canDrag ? "Arraste um post para outro dia para reagendar." : "Toque em um post para ver a prévia."}
        actions={
          can("dates.add") && (
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus /> Data da marca
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <IconButton label="Anterior" onClick={() => move(-1)}>
            <ChevronLeft />
          </IconButton>
          <IconButton label="Próximo" onClick={() => move(1)}>
            <ChevronRight />
          </IconButton>
          <h2 className="ml-1 text-[20px] font-semibold tracking-tight">{title}</h2>
        </div>
        <Button size="sm" variant="plain" onClick={() => { setCursor(startOfDay(new Date())); setSelected(startOfDay(new Date())); }}>
          Hoje
        </Button>
        <Segmented
          className="ml-auto"
          value={view}
          onChange={setView}
          options={[
            { value: "mes", label: "Mês" },
            { value: "semana", label: "Semana" },
            { value: "lista", label: "Lista" },
          ]}
        />
      </div>

      {view === "mes" && (
        <>
          <div className="overflow-hidden tile">
            <div className="grid grid-cols-7 border-b border-hairline">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-2 text-center text-[12px] font-medium text-label-2">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthDays.slice(0, weeksNeeded * 7).map((d, i) => {
                const k = ymd(d);
                const ps = byDay.get(k) ?? [];
                const ss = specialsByDay.get(k) ?? [];
                const inMonth = d.getMonth() === cursor.getMonth();
                const isToday = sameDay(d, today);
                const isSel = sameDay(d, selected);
                return (
                  <div
                    key={k}
                    {...dropProps(d)}
                    onClick={() => setSelected(d)}
                    className={cn(
                      "min-h-[64px] cursor-pointer border-hairline p-1 transition-colors sm:min-h-[120px] sm:p-1.5",
                      i % 7 !== 6 && "border-r",
                      i < (weeksNeeded - 1) * 7 && "border-b",
                      !inMonth && "bg-fill/40",
                      dragOver === k && "bg-brand-soft",
                      isSel && "max-sm:bg-brand-soft"
                    )}
                  >
                    <div className="mb-1 flex justify-center sm:justify-start">
                      <span
                        className={cn(
                          "grid size-6 place-items-center rounded-full text-[13px] tabular-nums",
                          isToday ? "bg-lime font-semibold text-lime-ink" : inMonth ? "text-label" : "text-label-3"
                        )}
                      >
                        {d.getDate()}
                      </span>
                    </div>
                    {/* Celular: pontos */}
                    <div className="flex flex-wrap justify-center gap-0.5 sm:hidden">
                      {ss.length > 0 && <span className="size-1.5 rounded-full bg-[#ffb800]" />}
                      {ps.slice(0, 4).map((p) => (
                        <StatusDot key={p.id} status={p.status} className="size-1.5" />
                      ))}
                    </div>
                    {/* Desktop: chips */}
                    <div className="hidden space-y-0.5 sm:block">
                      {ss.slice(0, 2).map((s) => (
                        <SpecialChip key={s.id} s={s} />
                      ))}
                      {ps.slice(0, 3).map((p) => (
                        <PostChip key={p.id} p={p} canDrag={canDrag} onOpen={setOpen} />
                      ))}
                      {ps.length > 3 && <p className="px-1 text-[11px] text-label-2">mais {ps.length - 3}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dia selecionado (principalmente para o celular) */}
          <div className="mt-6 sm:hidden">
            <h3 className="mb-2 px-1 text-[17px] font-semibold">{capitalize(fmt.long(selected))}</h3>
            <div className="space-y-2">
              {selectedSpecials.map((s) => (
                <SpecialChip key={s.id} s={s} />
              ))}
            </div>
            <div className="mt-2 overflow-hidden tile">
              {selectedPosts.length === 0 ? (
                <p className="px-4 py-5 text-[14px] text-label-2">Nenhum post neste dia.</p>
              ) : (
                selectedPosts.map((p) => (
                  <button key={p.id} onClick={() => setOpen(p)} className="flex w-full items-center gap-3 border-hairline px-4 py-3 text-left [&:not(:first-child)]:border-t">
                    <PostThumb post={p} className="h-14 w-11 rounded-[3px]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.title}</p>
                      <StatusPill status={p.status} className="mt-1" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {view === "semana" && (
        <div className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="grid min-w-[760px] grid-cols-7 gap-2">
            {weekDays.map((d) => {
              const k = ymd(d);
              const ps = byDay.get(k) ?? [];
              const ss = specialsByDay.get(k) ?? [];
              return (
                <div key={k} {...dropProps(d)} className={cn("min-h-[420px] tile p-2 transition-colors", dragOver === k && "bg-brand-soft")}>
                  <div className="mb-2 px-1">
                    <p className="text-[12px] text-label-2">{WEEKDAYS[(d.getDay() + 6) % 7]}</p>
                    <p className={cn("text-[20px] font-semibold tabular-nums", sameDay(d, today) && "text-brand")}>{d.getDate()}</p>
                  </div>
                  <div className="space-y-1">
                    {ss.map((s) => (
                      <SpecialChip key={s.id} s={s} />
                    ))}
                  </div>
                  <div className="mt-2 space-y-2">
                    {ps.map((p) => (
                      <button
                        key={p.id}
                        draggable={canDrag}
                        onDragStart={(e) => e.dataTransfer.setData("text/post", p.id)}
                        onClick={() => setOpen(p)}
                        className={cn("block w-full rounded-[4px] p-1 text-left transition-colors hover:bg-fill", canDrag && "cursor-grab")}
                      >
                        <PostThumb post={p} className="aspect-[4/5] w-full rounded-[3px]" />
                        <p className="mt-1.5 flex items-center gap-1.5 px-0.5 text-[12px] text-label-2">
                          <StatusDot status={p.status} />
                          {fmt.time(p.date)}
                        </p>
                        <p className="line-clamp-2 px-0.5 text-[13px] leading-snug font-medium">{p.title}</p>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === "lista" && (
        <div className="space-y-6">
          {listDays.length === 0 && (
            <div className="tile">
              <Empty title="Nada neste mês" text="Use as setas para ver outros meses." />
            </div>
          )}
          {listDays.map(({ d, posts: ps, specials: ss }) => (
            <section key={ymd(d)}>
              <h3 className={cn("mb-2 px-1 text-[15px] font-semibold", sameDay(d, today) && "text-brand")}>{capitalize(fmt.long(d))}</h3>
              {ss.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {ss.map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1">
                      <SpecialChip s={s} />
                      {s.clientId && can("dates.add") && (
                        <button aria-label={`Remover ${s.name}`} className="text-label-3 hover:text-danger" onClick={() => removeSpecialDate(s.id)}>
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {ps.length > 0 && (
                <div className="overflow-hidden tile">
                  {ps.map((p) => (
                    <button key={p.id} onClick={() => setOpen(p)} className="flex w-full items-center gap-3 border-hairline px-4 py-3 text-left hover:bg-fill/60 [&:not(:first-child)]:border-t">
                      <PostThumb post={p} className="h-14 w-11 rounded-[3px]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{p.title}</p>
                        <PostMeta post={p} />
                      </div>
                      <StatusPill status={p.status} className="hidden sm:inline-flex" />
                    </button>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 px-1">
        {STATUS_ORDER.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5 text-[12px] text-label-2">
            <StatusDot status={s} />
            {STATUS[s].label}
          </span>
        ))}
      </div>

      {open && client && (
        <Modal open onClose={() => setOpen(null)} title={open.title} size="lg">
          <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_240px]">
            <FeedMock post={open} client={client} />
            <div className="space-y-4 text-[14px]">
              <StatusPill status={open.status} />
              <PostMeta post={open} className="flex" />
              {open.campaignId && <p className="text-label-2">Campanha: {db.campaigns.find((c) => c.id === open.campaignId)?.name}</p>}
              {open.productIds.length > 0 && (
                <div>
                  <p className="mb-1 text-label-2">Produtos</p>
                  <ul className="space-y-0.5">
                    {open.productIds.map((id) => (
                      <li key={id}>{db.products.find((p) => p.id === id)?.name}</li>
                    ))}
                  </ul>
                </div>
              )}
              <Link href={`/aprovacoes/${open.id}`} className="block">
                <Button variant="primary" className="w-full">
                  {open.status === "aguardando" && can("post.approve") ? "Revisar e aprovar" : "Ver detalhes e histórico"}
                </Button>
              </Link>
            </div>
          </div>
        </Modal>
      )}

      <AddDateModal
        open={adding}
        onClose={() => setAdding(false)}
        onSave={(name, date) => {
          addSpecialDate({ name, date });
          setAdding(false);
          setCursor(parseYmd(date));
          toast.success("Data adicionada ao calendário");
        }}
      />
    </>
  );
}

function PostChip({ p, canDrag, onOpen }: { p: Post; canDrag: boolean; onOpen: (p: Post) => void }) {
  return (
    <button
      draggable={canDrag}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/post", p.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(p);
      }}
      className={cn(
        "flex w-full items-center gap-1.5 rounded-[2px] py-0.5 pr-1 pl-0.5 text-left text-[12px] transition-colors hover:bg-fill",
        canDrag && "cursor-grab active:cursor-grabbing"
      )}
      style={{ boxShadow: `inset 2px 0 0 ${STATUS[p.status].color}` }}
      title={`${p.title}: ${STATUS[p.status].label}`}
    >
      <PostThumb post={p} className="ml-1 h-[22px] w-[18px] shrink-0 rounded-[4px]" />
      <span className="shrink-0 text-label-2 tabular-nums">{fmt.time(p.date)}</span>
      <span className="truncate">{p.title}</span>
    </button>
  );
}

function SpecialChip({ s }: { s: SpecialDate }) {
  if (s.kind === "feriado")
    return (
      <span
        className="flex items-center gap-1 truncate rounded-[2px] px-1.5 py-0.5 text-[11px] font-medium text-[#2b5fb3] dark:text-[#8fb6ff]"
        style={{ background: "color-mix(in oklab, #3b82f6 14%, transparent)" }}
        title={`Feriado nos EUA: ${s.name}`}
      >
        <Flag className="size-3 shrink-0" />
        <span className="truncate">{s.name}</span>
      </span>
    );
  return (
    <span
      className={cn("flex items-center gap-1 truncate rounded-[2px] px-1.5 py-0.5 text-[11px] font-medium", s.kind === "comemorativa" ? "text-[#a86b00] dark:text-[#ffc85c]" : "text-brand")}
      style={{ background: s.kind === "comemorativa" ? "color-mix(in oklab, #ffb800 14%, transparent)" : "var(--brand-soft)" }}
      title={s.name}
    >
      {s.kind === "comemorativa" ? <Gift className="size-3 shrink-0" /> : <Sparkle className="size-3 shrink-0" />}
      <span className="truncate">{s.name}</span>
    </span>
  );
}

function AddDateModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (name: string, date: string) => void }) {
  const [name, setName] = useState("");
  const [date, setDate] = useState(ymd(new Date()));
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nova data da marca"
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!name.trim()} onClick={() => onSave(name.trim(), date)}>
            Adicionar data
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-[14px] text-label-2">Lançamentos de coleção, aniversário da loja, eventos. A data aparece no calendário da agência e do cliente.</p>
        <Field label="Nome">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Lançamento Coleção Aurora" autoFocus />
        </Field>
        <Field label="Data">
          <input className={inputCls} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
