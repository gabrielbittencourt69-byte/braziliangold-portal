"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Aperture, Ban, ChevronRight, Lock, PanelsTopLeft, Plus, Trash2 } from "lucide-react";
import { ClientTabsSettings, tabsStatus } from "@/components/client-tabs-settings";
import { toast } from "sonner";
import { useNow, useStore } from "@/lib/store";
import { deliveries } from "@/lib/metrics";
import { monthCount, type Client } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ImageFrameSettings, imageFrameStatus } from "@/components/imageframe-settings";
import { AgencyOnly } from "@/components/shell";
import { Button, Empty, Modal, PageHeader } from "@/components/kit";
import { ClientForm, RemoveClient } from "@/components/client-form";

export default function ClientesPage() {
  return (
    <AgencyOnly>
      <Clientes />
    </AgencyOnly>
  );
}

function Clientes() {
  const { db, switchClient } = useStore();
  const router = useRouter();
  const now = useNow(60_000);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Client | null>(null);
  const [framing, setFraming] = useState<Client | null>(null);
  const [tabbing, setTabbing] = useState<Client | null>(null);

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle="Cada cliente vê apenas o próprio portal, com a marca dele."
        actions={
          <Button size="sm" variant="primary" onClick={() => setCreating(true)}>
            <Plus /> Novo cliente
          </Button>
        }
      />
      {db.clients.length === 0 ? (
        <Empty title="Nenhum cliente ainda" text="Cadastre o primeiro cliente para começar." />
      ) : (
        <div className="overflow-hidden tile">
          <div className="hidden grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_136px] gap-4 border-b border-hairline px-5 py-2.5 text-[12px] font-medium text-label-2 md:grid">
            <span>Cliente</span>
            <span>Pendências</span>
            <span>Atrasos</span>
            <span>Entregas do mês</span>
            <span>Saúde</span>
            <span />
          </div>
          {db.clients.map((c) => {
            const posts = db.posts.filter((p) => p.clientId === c.id);
            const pending = posts.filter((p) => p.status === "aguardando");
            const late = pending.filter((p) => p.deadline && new Date(p.deadline).getTime() < now).length;
            const ajustes = posts.filter((p) => p.status === "ajuste").length;
            const d = deliveries(posts, c, new Date(now));
            const health = late > 0 ? { label: "Atenção", color: "var(--st-ajuste)" } : ajustes > 1 || pending.length > 5 ? { label: "Acompanhar", color: "var(--st-aguardando)" } : { label: "Em dia", color: "var(--st-aprovado)" };
            const iframe = imageFrameStatus(c, monthCount(db.creations, c.id));
            const tabs = tabsStatus(c);
            const enter = () => {
              switchClient(c.id);
              router.push("/inicio");
            };
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                onClick={enter}
                onKeyDown={(e) => e.key === "Enter" && enter()}
                className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_136px] items-center gap-4 border-hairline px-5 py-4 text-left transition-colors hover:bg-fill/60 md:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_136px] [&:not(:last-child)]:border-b"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full font-serif text-[15px] text-white" style={{ background: c.brandColor }}>
                    {c.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{c.name}</p>
                    <p className="truncate text-[13px] text-label-2">
                      @{c.handle} · {c.segment} · {tabs.blocked ? `${tabs.open + 1}/${tabs.total + 1} abas · ` : ""}
                      <span className={iframe.blocked ? "text-danger" : undefined}>ImageFrame {iframe.label.toLowerCase()}</span>
                    </p>
                    <p className="mt-1 text-[13px] text-label-2 md:hidden">
                      {pending.length} pendentes, {late} atrasadas, {d.total}/{d.contracted} entregas
                    </p>
                  </div>
                </div>
                <span className="hidden text-[15px] tabular-nums md:block">{pending.length}</span>
                <span className="hidden text-[15px] tabular-nums md:block" style={{ color: late ? "var(--st-ajuste)" : undefined }}>
                  {late}
                </span>
                <span className="hidden md:block">
                  <span className="text-[15px] tabular-nums">
                    {d.total}/{d.contracted}
                  </span>
                  <span className="mt-1 block h-1 w-full max-w-24 overflow-hidden rounded-full bg-fill">
                    <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (d.total / Math.max(1, d.contracted)) * 100)}%`, background: c.brandColor }} />
                  </span>
                </span>
                <span className="hidden items-center gap-1.5 text-[14px] md:flex" style={{ color: health.color }}>
                  <span className="size-2 rounded-full" style={{ background: health.color }} />
                  {health.label}
                </span>
                <span className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    title={`Abas de ${c.name}: ${tabs.open + 1} de ${tabs.total + 1} liberadas`}
                    aria-label={`Abas de ${c.name}: ${tabs.open + 1} de ${tabs.total + 1} liberadas`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setTabbing(c);
                    }}
                    className={cn(
                      "relative grid size-8 place-items-center rounded-[4px] transition-colors hover:bg-fill hover:text-label",
                      tabs.blocked ? "text-label-2" : "text-label-3"
                    )}
                  >
                    <PanelsTopLeft className="size-4" />
                    {tabs.blocked > 0 && <Lock className="absolute right-0.5 bottom-0.5 size-2.5" />}
                  </button>
                  <button
                    type="button"
                    title={`ImageFrame de ${c.name}: ${iframe.label}`}
                    aria-label={`ImageFrame de ${c.name}: ${iframe.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setFraming(c);
                    }}
                    className={cn(
                      "grid size-8 place-items-center rounded-[4px] transition-colors hover:bg-fill hover:text-label",
                      iframe.blocked ? "text-danger" : "text-label-3"
                    )}
                  >
                    {iframe.blocked ? <Ban className="size-4" /> : <Aperture className="size-4" />}
                  </button>
                  <button
                    type="button"
                    title={`Remover ${c.name}`}
                    aria-label={`Remover ${c.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRemoving(c);
                    }}
                    className="grid size-8 place-items-center rounded-[4px] text-label-3 transition-colors hover:bg-fill hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                  <ChevronRight className="size-5 text-label-3" />
                </span>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Novo cliente" size="sm">
        <ClientForm
          onDone={(id) => {
            setCreating(false);
            switchClient(id);
            toast.success("Cliente cadastrado. Agora crie os acessos dele em Acessos.");
          }}
          onCancel={() => setCreating(false)}
        />
      </Modal>
      <RemoveClient client={removing} onClose={() => setRemoving(null)} />
      <ImageFrameSettings client={framing} onClose={() => setFraming(null)} />
      <ClientTabsSettings client={tabbing} onClose={() => setTabbing(null)} />
    </>
  );
}

