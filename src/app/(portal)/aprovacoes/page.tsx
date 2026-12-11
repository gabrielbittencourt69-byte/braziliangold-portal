"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Layers } from "lucide-react";
import { toast } from "sonner";
import { useNow, useStore } from "@/lib/store";
import { Button, Countdown, Empty, Field, Group, inputCls, Modal, PageHeader, PartBadge, Segmented } from "@/components/kit";
import { PostMeta, PostThumb } from "@/components/post";
import type { Post } from "@/lib/types";

type Tab = "pendentes" | "ajustes" | "aprovadas";

export default function AprovacoesPage() {
  const { posts, db, can, decide, me } = useStore();
  const now = useNow(60_000);
  const [tab, setTab] = useState<Tab>("pendentes");
  const [bulk, setBulk] = useState<{ name: string; posts: Post[] } | null>(null);
  const [bulkComment, setBulkComment] = useState("");

  const pending = posts.filter((p) => p.status === "aguardando").sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? ""));
  const ajustes = posts.filter((p) => p.status === "ajuste");
  const aprovadas = posts
    .filter((p) => ["aprovado", "agendado", "publicado"].includes(p.status) && p.audit.some((a) => a.action === "aprovou_arte" || a.action === "aprovou_legenda"))
    .sort((a, b) => b.date.localeCompare(a.date));

  // Campanhas com duas ou mais peças pendentes viram um conjunto.
  const byCampaign = new Map<string, Post[]>();
  for (const p of pending) if (p.campaignId) byCampaign.set(p.campaignId, [...(byCampaign.get(p.campaignId) ?? []), p]);
  const groups = [...byCampaign.entries()].filter(([, ps]) => ps.length >= 2).map(([id, ps]) => ({ campaign: db.campaigns.find((c) => c.id === id)!, posts: ps }));
  const grouped = new Set(groups.flatMap((g) => g.posts.map((p) => p.id)));
  const singles = pending.filter((p) => !grouped.has(p.id));

  const row = (p: Post) => {
    const late = p.deadline && new Date(p.deadline).getTime() < now;
    return (
      <Link key={p.id} href={`/aprovacoes/${p.id}`} className="flex gap-3.5 border-hairline px-4 py-3.5 transition-colors hover:bg-fill/60 [&:not(:first-child)]:border-t">
        <PostThumb post={p} className="h-[76px] w-[61px] shrink-0 rounded-[4px]" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 truncate text-[15px] font-medium">{p.title}</p>
            <span className="shrink-0 text-[12px] text-label-3">v{p.versions.length}</span>
          </div>
          <PostMeta post={p} />
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            <PartBadge status={p.art} label="Arte" />
            <PartBadge status={p.caption} label="Legenda" />
          </div>
          {p.deadline && p.status === "aguardando" && (
            <p className="mt-1 flex items-center gap-1 text-[13px]">
              {late && <AlertTriangle className="size-3.5 text-danger" />}
              <Countdown iso={p.deadline} />
              {late && <span className="text-danger">. Este post pode atrasar.</span>}
            </p>
          )}
        </div>
      </Link>
    );
  };

  const approveCampaign = () => {
    if (!bulk) return;
    try {
      for (const p of bulk.posts) {
        if (p.art !== "aprovado") decide(p.id, "arte", "aprovado", bulkComment || undefined);
        if (p.caption !== "aprovado") decide(p.id, "legenda", "aprovado");
      }
      toast.success(`Campanha ${bulk.name} aprovada`, { description: `${bulk.posts.length} peças seguem para agendamento.` });
      setBulk(null);
      setBulkComment("");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader
        title="Aprovações"
        subtitle={me?.role === "agency" ? "O que está com o cliente agora." : "Aprove arte e legenda separadamente ou peça ajuste com um comentário."}
      />
      <Segmented
        className="mb-6"
        value={tab}
        onChange={setTab}
        options={[
          { value: "pendentes", label: `Pendentes ${pending.length ? `(${pending.length})` : ""}` },
          { value: "ajustes", label: `Em ajuste ${ajustes.length ? `(${ajustes.length})` : ""}` },
          { value: "aprovadas", label: "Aprovadas" },
        ]}
      />

      {tab === "pendentes" && (
        <div className="space-y-8">
          {pending.length === 0 && (
            <div className="tile">
              <Empty icon={<CheckCircle2 />} title="Nada esperando aprovação" text="Você recebe um aviso por e-mail e WhatsApp assim que uma peça nova chegar." />
            </div>
          )}
          {groups.map(({ campaign, posts: ps }) => (
            <Group
              key={campaign.id}
              title={
                <span className="flex items-center gap-2">
                  <Layers className="size-[18px] text-brand" />
                  Campanha {campaign.name}
                  <span className="text-[14px] font-normal text-label-2">{ps.length} peças</span>
                </span>
              }
              action={
                can("post.approve") && (
                  <Button size="sm" variant="plain" onClick={() => setBulk({ name: campaign.name, posts: ps })}>
                    Aprovar campanha
                  </Button>
                )
              }
            >
              {ps.map(row)}
            </Group>
          ))}
          {singles.length > 0 && <Group title={groups.length ? "Peças individuais" : undefined}>{singles.map(row)}</Group>}
        </div>
      )}

      {tab === "ajustes" && (
        <Group>{ajustes.length ? ajustes.map(row) : <Empty title="Nenhum ajuste em andamento" />}</Group>
      )}

      {tab === "aprovadas" && (
        <Group>{aprovadas.length ? aprovadas.map(row) : <Empty title="Nenhuma peça aprovada ainda" />}</Group>
      )}

      <Modal
        open={!!bulk}
        onClose={() => setBulk(null)}
        title={`Aprovar ${bulk?.name ?? ""}`}
        size="sm"
        footer={
          <>
            <Button onClick={() => setBulk(null)}>Cancelar</Button>
            <Button variant="success" onClick={approveCampaign}>
              Aprovar {bulk?.posts.length} peças
            </Button>
          </>
        }
      >
        <p className="text-[15px] text-label-2">Arte e legenda de todas as peças desta campanha serão aprovadas. Se quiser ajustar alguma, abra a peça antes.</p>
        <div className="scrollbar-none mt-4 flex gap-2 overflow-x-auto">
          {bulk?.posts.map((p) => (
            <PostThumb key={p.id} post={p} className="h-24 w-[77px] shrink-0 rounded-[4px]" />
          ))}
        </div>
        <Field label="Comentário (opcional)" className="mt-4">
          <textarea className={inputCls} rows={2} value={bulkComment} onChange={(e) => setBulkComment(e.target.value)} placeholder="Ficou lindo, podem agendar." />
        </Field>
      </Modal>
    </>
  );
}
