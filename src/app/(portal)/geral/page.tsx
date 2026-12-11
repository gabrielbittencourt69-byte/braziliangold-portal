"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { useNow, useStore } from "@/lib/store";
import type { Client } from "@/lib/types";
import { AgencyOnly } from "@/components/shell";
import { Logotype } from "@/components/logotype";
import { Group, PageHeader } from "@/components/kit";

/** Área mestre do administrador: todos os clientes num só lugar. */
export default function GeralPage() {
  const { me } = useStore();
  const router = useRouter();
  // Depois do login todos caem aqui; cliente segue para o próprio Início.
  useEffect(() => {
    if (me && me.role !== "agency") router.replace("/inicio");
  }, [me, router]);
  if (me && me.role !== "agency") return null;
  return (
    <AgencyOnly>
      <Geral />
    </AgencyOnly>
  );
}

const DAY = 86_400_000;
const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" }).replace(".", "");
const fmtShort = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const fmtTime =(iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function Geral() {
  const { db, switchClient } = useStore();
  const router = useRouter();
  const now = useNow(60_000);

  const open = (c: Client, href = "/inicio") => {
    switchClient(c.id);
    router.push(href);
  };
  const byId = new Map(db.clients.map((c) => [c.id, c]));

  const waiting = db.posts.filter((p) => p.status === "aguardando");
  const late = waiting.filter((p) => p.deadline && new Date(p.deadline).getTime() < now);
  const adjust = db.posts.filter((p) => p.status === "ajuste");
  const newReq = db.requests.filter((r) => r.status === "novo");
  const week = db.posts
    .filter((p) => {
      const t = new Date(p.date).getTime();
      return t >= now && t < now + 7 * DAY && p.status !== "ideia";
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const totals = [
    { label: "Aguardando aprovação", value: waiting.length },
    { label: "Prazo vencido", value: late.length, alert: late.length > 0 },
    { label: "Em ajuste", value: adjust.length },
    { label: "Pedidos novos", value: newReq.length },
    { label: "Publicações em 7 dias", value: week.length },
  ];

  return (
    <>
      <PageHeader title="Visão geral" subtitle="Todos os clientes do The Frame num só lugar. Clique em um cliente para entrar na área dele." />

      {/* Números da agência inteira */}
      <div className="mb-14 grid grid-cols-2 gap-x-6 gap-y-8 border-y border-hairline py-8 sm:grid-cols-3 lg:grid-cols-5">
        {totals.map((t) => (
          <div key={t.label}>
            <p className="text-[clamp(32px,4vw,48px)] leading-none font-semibold tracking-[-0.04em] tabular-nums" style={{ color: t.alert ? "var(--st-ajuste)" : undefined }}>
              {t.value}
            </p>
            <p className="mt-2 text-[13px] text-label-2">{t.label}</p>
          </div>
        ))}
      </div>

      {/* Um cartão por cliente, na cor da marca */}
      <Group title={`Clientes · ${db.clients.length}`} className="mb-14">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {db.clients.map((c) => {
            const posts = db.posts.filter((p) => p.clientId === c.id);
            const w = posts.filter((p) => p.status === "aguardando");
            const l = w.filter((p) => p.deadline && new Date(p.deadline).getTime() < now).length;
            const a = posts.filter((p) => p.status === "ajuste").length;
            const r = db.requests.filter((x) => x.clientId === c.id && x.status === "novo").length;
            const people = db.users.filter((u) => u.role === "client" && u.clientId === c.id).length;
            const next = posts.filter((p) => new Date(p.date).getTime() >= now && p.status !== "ideia").sort((x, y) => x.date.localeCompare(y.date))[0];
            return (
              <button
                key={c.id}
                onClick={() => open(c)}
                className="group flex flex-col overflow-hidden rounded-[4px] border border-hairline text-left transition-shadow hover:shadow-[var(--shadow-float)]"
              >
                <div className="relative flex h-28 items-end justify-between p-4" style={{ background: c.brandColor }}>
                  <Logotype text={c.logoText || c.name} className="block max-w-[80%] truncate text-[13px] text-white" />
                  <ArrowUpRight className="size-5 text-white/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  <span className="absolute top-4 left-4 font-mono text-[10px] tracking-[0.18em] uppercase" style={{ color: c.accentColor ?? "rgb(255 255 255 / 0.7)" }}>
                    {c.segment}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 border-b border-hairline px-4 py-4">
                  {[
                    ["Aprovar", w.length],
                    ["Vencidos", l],
                    ["Ajustes", a],
                    ["Pedidos", r],
                  ].map(([label, n]) => (
                    <div key={label as string}>
                      <p className="text-[20px] leading-none font-semibold tabular-nums" style={{ color: label === "Vencidos" && (n as number) > 0 ? "var(--st-ajuste)" : undefined }}>
                        {n}
                      </p>
                      <p className="mt-1.5 text-[11.5px] text-label-2">{label}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-1 flex-col gap-1 px-4 py-3.5 text-[13px]">
                  <p className="truncate text-label-2">
                    Próximo: <span className="text-label">{next ? `${next.title} · ${fmtDay(next.date)}` : "nada agendado"}</span>
                  </p>
                  <p className="text-label-3">
                    @{c.handle} · {people} {people === 1 ? "acesso" : "acessos"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Group>

      <div className="grid gap-14 lg:grid-cols-2">
        {/* Agenda da semana de todos os clientes */}
        <Group title="Próximos 7 dias">
          {week.length === 0 ? (
            <p className="py-4 text-[14px] text-label-3">Nenhuma publicação nos próximos 7 dias.</p>
          ) : (
            week.slice(0, 12).map((p) => {
              const c = byId.get(p.clientId);
              if (!c) return null;
              return (
                <button
                  key={p.id}
                  onClick={() => open(c, p.status === "aguardando" || p.status === "ajuste" ? `/aprovacoes/${p.id}` : "/calendario")}
                  className="flex w-full items-center gap-3 border-b border-hairline py-3 text-left last:border-0 hover:bg-fill/60"
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: c.brandColor }} />
                  <span className="w-[92px] shrink-0 text-[12.5px] whitespace-nowrap text-label-2 tabular-nums">
                    {fmtShort(p.date)} · {fmtTime(p.date)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px]">{p.title}</span>
                  <span className="hidden shrink-0 text-[12px] text-label-3 sm:block">{c.name}</span>
                </button>
              );
            })
          )}
        </Group>

        {/* O que precisa da sua atenção */}
        <Group title="Precisa de atenção">
          {late.length + adjust.length + newReq.length === 0 ? (
            <p className="py-4 text-[14px] text-label-3">Tudo em dia.</p>
          ) : (
            <>
              {late.map((p) => {
                const c = byId.get(p.clientId);
                return c ? <AttentionRow key={p.id} color={c.brandColor} tag="Prazo vencido" alert title={p.title} client={c.name} onClick={() => open(c, `/aprovacoes/${p.id}`)} /> : null;
              })}
              {adjust.map((p) => {
                const c = byId.get(p.clientId);
                return c ? <AttentionRow key={p.id} color={c.brandColor} tag="Ajuste pedido" title={p.title} client={c.name} onClick={() => open(c, `/aprovacoes/${p.id}`)} /> : null;
              })}
              {newReq.map((r) => {
                const c = byId.get(r.clientId);
                return c ? <AttentionRow key={r.id} color={c.brandColor} tag="Pedido novo" title={r.interests.join(", ") || r.message || "Pedido de arte"} client={c.name} onClick={() => open(c, "/pedido")} /> : null;
              })}
            </>
          )}
        </Group>
      </div>
    </>
  );
}

function AttentionRow({ color, tag, title, client, alert, onClick }: { color: string; tag: string; title: string; client: string; alert?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 border-b border-hairline py-3 text-left last:border-0 hover:bg-fill/60">
      <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />
      <span className="w-28 shrink-0 text-[12.5px]" style={{ color: alert ? "var(--st-ajuste)" : "var(--label-2)" }}>
        {tag}
      </span>
      <span className="min-w-0 flex-1 truncate text-[14px]">{title}</span>
      <span className="hidden shrink-0 text-[12px] text-label-3 sm:block">{client}</span>
    </button>
  );
}
