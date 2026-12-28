"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useNow, useStore } from "@/lib/store";
import { addDays, capitalize, fmt, sameDay, startOfDay } from "@/lib/dates";
import { deliveries } from "@/lib/metrics";
import { FORMATS } from "@/lib/meta";
import { Chip, Countdown, Empty, Group, Media, MetricTile, StatusDot } from "@/components/kit";
import { latest, PostRow, PostThumb } from "@/components/post";
import { cn } from "@/lib/utils";
import { Logotype } from "@/components/logotype";
import { tabBlocked } from "@/lib/nav";
import { NextTask } from "@/components/tasks";
import type { Post } from "@/lib/types";

function greeting(h: number) {
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

/** Destaque cinematográfico: a peça mais urgente ocupa a tela, com o fundo desfocado da própria imagem. */
function Feature({ post, isAgency }: { post: Post; isAgency: boolean }) {
  const src = latest(post).images[0];
  const tall = post.format === "reels" || post.format === "stories";
  return (
    <Link href={`/aprovacoes/${post.id}`} className="group relative block overflow-hidden bg-black text-white">
      <Media src={src} className="absolute inset-0 size-full object-cover opacity-90 sm:scale-110 sm:opacity-60 sm:blur-2xl" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/70 sm:to-black/10" />
      <div className="relative grid min-h-[460px] grid-cols-1 gap-6 p-5 sm:min-h-[420px] sm:grid-cols-[minmax(0,1fr)_auto] sm:p-8">
        <div className="flex flex-col">
          <p className="micro !text-white/70">
            {isAgency ? "Com o cliente" : "Para aprovar"} <span className="mx-1.5">—</span> {FORMATS[post.format].label}
          </p>
          <div className="mt-auto">
            <h2 className="max-w-[16ch] text-[clamp(30px,4vw,48px)] leading-[1.02] font-medium tracking-[-0.04em]">{post.title}</h2>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/70">
              <span>{capitalize(fmt.weekdayDay(new Date(post.date)))}, {fmt.time(post.date)}</span>
              {post.deadline && (
                <span>
                  Prazo <Countdown iso={post.deadline} className="!text-white" />
                </span>
              )}
            </p>
            <span className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-black transition-transform group-hover:translate-x-0.5">
              {isAgency ? "Abrir" : "Revisar"} <ArrowRight className="size-4" />
            </span>
          </div>
        </div>
        <PostThumb post={post} className={cn("hidden self-center shadow-2xl sm:block", tall ? "aspect-[9/16] h-[340px]" : "aspect-[4/5] h-[320px]")} />
      </div>
    </Link>
  );
}

export default function InicioPage() {
  const { me, client, posts, db } = useStore();
  const now = useNow(60_000);

  const pending = useMemo(
    () => posts.filter((p) => p.status === "aguardando").sort((a, b) => (a.deadline ?? a.date).localeCompare(b.deadline ?? b.date)),
    [posts]
  );
  const ajustes = posts.filter((p) => p.status === "ajuste");
  const week = useMemo(() => {
    const start = startOfDay(new Date(now));
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      return { d, posts: posts.filter((p) => sameDay(new Date(p.date), d)).sort((a, b) => a.date.localeCompare(b.date)) };
    });
  }, [posts, now]);
  const del = client ? deliveries(posts, client, new Date(now)) : null;
  const notices = db.notices.filter((n) => n.clientId === client?.id);
  const overdue = pending.filter((p) => p.deadline && new Date(p.deadline).getTime() < now);
  const isAgency = me?.role === "agency";

  if (!me || !client || !del) return null;
  const month = new Date(now).getMonth();
  const scheduled = posts.filter((p) => p.status === "agendado").length;
  const published = posts.filter((p) => p.status === "publicado" && new Date(p.date).getMonth() === month).length;
  // Seções que a agência ainda não liberou para o cliente somem do Início (a agência vê tudo).
  const can = (href: string) => isAgency || !tabBlocked(client.blockedTabs, href);
  const canApprove = can("/aprovacoes");
  const featured = canApprove ? pending[0] : undefined;
  const tiles = [
    canApprove && (
      <MetricTile
        key="aprovar"
        href="/aprovacoes"
        label={isAgency ? "Com o cliente" : "Para aprovar"}
        value={pending.length}
        chip={overdue.length ? <Chip tone="danger">{overdue.length} vencido{overdue.length > 1 ? "s" : ""}</Chip> : undefined}
      />
    ),
    canApprove && <MetricTile key="ajustes" href="/aprovacoes" label="Ajustes" value={ajustes.length} />,
    can("/calendario") && <MetricTile key="agendados" href="/calendario" label="Agendados" value={scheduled} />,
    can("/criativos") && <MetricTile key="publicados" href="/criativos" label="Publicados" value={published} unit="no mês" />,
  ].filter(Boolean);
  const postHref = (p: Post) =>
    (p.status === "aguardando" || p.status === "ajuste") && canApprove
      ? `/aprovacoes/${p.id}`
      : can("/criativos")
        ? `/criativos?post=${p.id}`
        : canApprove
          ? `/aprovacoes/${p.id}`
          : null;

  return (
    <>
      {/* Cabeçalho editorial */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="micro">01 — Início</p>
        <p className="micro">{capitalize(fmt.long(new Date(now)))}</p>
      </div>
      <h1 className="title-xl mb-10 max-w-[22ch] sm:mb-14">
        {greeting(new Date(now).getHours())}, {me.name.split(" ")[0]}.{" "}
        <span className={cn("text-label-3", !canApprove && "hidden")}>
          {pending.length === 0
            ? "Nada esperando aprovação."
            : isAgency
              ? `${pending.length} ${pending.length === 1 ? "peça está" : "peças estão"} com o cliente`
              : `${pending.length} ${pending.length === 1 ? "peça espera" : "peças esperam"} sua aprovação`}
          {pending.length > 0 && (overdue.length ? `, ${overdue.length} com prazo vencido.` : ".")}
        </span>
      </h1>

      {/* Destaque */}
      {featured ? (
        <Feature post={featured} isAgency={isAgency} />
      ) : (
        <div className="panel-sky grid min-h-[280px] place-items-center p-8">
          <Logotype text={client.logoText || client.name} centered className="text-[14px] text-white/90 sm:text-[16px]" />
        </div>
      )}

      {/* Dados do mês */}
      {tiles.length > 0 && <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4 lg:gap-x-10">{tiles}</div>}

      {can("/tarefas") && <NextTask className="mt-12" />}

      {/* Fila, entregas e avisos */}
      <div className={cn("mt-16 grid gap-12 lg:gap-14", canApprove && "lg:grid-cols-[minmax(0,1fr)_320px]")}>
        <div className={cn("min-w-0 space-y-12", !canApprove && "hidden")}>
          <Group
            title={isAgency ? "Esperando o cliente" : "Precisa da sua aprovação"}
            action={
              <Link href="/aprovacoes" className="micro hover:!text-label">
                Ver fila
              </Link>
            }
          >
            {pending.length === 0 ? (
              <Empty icon={<CheckCircle2 />} title="Tudo aprovado" text="Quando houver uma peça nova, ela aparece aqui e você recebe um aviso." />
            ) : (
              pending.slice(0, 5).map((p) => (
                <PostRow key={p.id} post={p} href={`/aprovacoes/${p.id}`} right={p.deadline ? <Countdown iso={p.deadline} className="text-[13px]" /> : undefined} />
              ))
            )}
          </Group>

          {ajustes.length > 0 && (
            <Group title={isAgency ? "Ajustes para fazer" : "Ajustes em andamento"}>
              {ajustes.map((p) => (
                <PostRow key={p.id} post={p} href={`/aprovacoes/${p.id}`} />
              ))}
            </Group>
          )}
        </div>

        <div className={cn("space-y-12", !canApprove && "grid gap-12 space-y-0 sm:grid-cols-2")}>
          <section>
            <h2 className="dot-label mb-5">Entregas de {fmt.month(new Date(now)).split(" ")[0]}</h2>
            <p className="num-xl text-[56px]">
              {del.total}
              <span className="text-label-3">/{del.contracted}</span>
            </p>
            <ul className="mt-6 space-y-4">
              {del.rows.map((r) => (
                <li key={r.label}>
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="text-label-2">{r.label}</span>
                    <span className="tabular-nums">
                      {r.done}
                      <span className="text-label-3">/{r.of}</span>
                    </span>
                  </div>
                  <div className="mt-2 h-px bg-hairline">
                    <div className="h-px bg-label transition-[width] duration-500" style={{ width: `${Math.min(100, (r.done / Math.max(1, r.of)) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="dot-label mb-4">Avisos da agência</h2>
            {notices.length === 0 ? (
              <p className="text-[14px] text-label-2">Nenhum aviso no momento.</p>
            ) : (
              <ul className="border-t border-hairline">
                {notices.map((n) => (
                  <li key={n.id} className="border-b border-hairline py-4 text-[14px] leading-relaxed text-label-2">
                    {n.text}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Linha do tempo da semana */}
      <section className={cn("mt-20", !can("/calendario") && "hidden")}>
        <div className="mb-8 flex items-center justify-between">
          <p className="micro">02 — Próximos 7 dias</p>
          <Link href="/calendario" className="micro hover:!text-label">
            Abrir calendário
          </Link>
        </div>
        <div className="scrollbar-none -mx-4 flex snap-x gap-6 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-7 sm:gap-5 sm:px-0">
          {week.map(({ d, posts: dayPosts }, i) => (
            <div key={i} className="relative w-[128px] shrink-0 snap-start sm:w-auto">
              {/* fio vertical da linha do tempo */}
              <span className="absolute top-[5px] bottom-0 left-[2px] w-px bg-hairline" />
              <p className={cn("relative flex items-center gap-2 text-[12px]", i === 0 ? "text-label" : "text-label-2")}>
                <span className={cn("size-[5px] rounded-full", i === 0 ? "bg-label" : "bg-label-3")} />
                {i === 0 ? "Hoje" : i === 1 ? "Amanhã" : capitalize(fmt.weekdayDay(d))}
              </p>
              <div className="mt-4 space-y-4 pl-3">
                {dayPosts.length === 0 && <p className="text-[12px] text-label-3">—</p>}
                {dayPosts.map((p) => {
                  const href = postHref(p);
                  const body = (
                    <>
                      <PostThumb post={p} className="aspect-[4/5] w-full transition-opacity hover:opacity-80" />
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-label-2">
                        <StatusDot status={p.status} className="size-1.5" />
                        <span className="truncate tabular-nums">{fmt.time(p.date)}</span>
                      </p>
                    </>
                  );
                  return href ? (
                    <Link key={p.id} href={href} className="block">
                      {body}
                    </Link>
                  ) : (
                    <div key={p.id}>{body}</div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
