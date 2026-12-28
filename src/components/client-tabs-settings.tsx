"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { clientTabs } from "@/lib/nav";
import type { Client } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, Modal } from "@/components/kit";

/** Quantas abas o cliente vê, para mostrar em listas. */
export function tabsStatus(client: Client, hasTasks: boolean) {
  const all = clientTabs(hasTasks);
  const blocked = (client.blockedTabs ?? []).filter((h) => all.some((t) => t.href === h)).length;
  return { blocked, open: all.length - blocked, total: all.length };
}

/** Agência: escolhe quais abas do portal o cliente vê. Início fica sempre liberado. */
export function ClientTabsSettings({ client, onClose }: { client: Client | null; onClose: () => void }) {
  return (
    <Modal open={!!client} onClose={onClose} title={client ? `Abas de ${client.name}` : "Abas"} size="sm">
      {client && <Form key={client.id} client={client} onClose={onClose} />}
    </Modal>
  );
}

function Form({ client, onClose }: { client: Client; onClose: () => void }) {
  const { db, setBlockedTabs } = useStore();
  const list = clientTabs(db.tasks.some((t) => t.clientId === client.id));
  const [blocked, setBlocked] = useState(() => new Set(client.blockedTabs ?? []));
  const toggle = (href: string) =>
    setBlocked((b) => {
      const n = new Set(b);
      if (n.has(href)) n.delete(href);
      else n.add(href);
      return n;
    });
  const open = list.filter((t) => !blocked.has(t.href)).length;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        try {
          setBlockedTabs(client.id, [...blocked]);
          toast.success(`${client.name} agora vê ${open + 1} de ${list.length + 1} abas.`);
          onClose();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
        }
      }}
    >
      <p className="text-[13.5px] text-label-2">
        Libere as abas aos poucos. Uma aba bloqueada some do menu do cliente e, se ele abrir o endereço direto, vê o aviso de que ainda não foi liberada.
      </p>
      <div className="mt-3 flex gap-2">
        <Button type="button" size="sm" variant="plain" onClick={() => setBlocked(new Set())}>
          Liberar todas
        </Button>
        <Button type="button" size="sm" variant="plain" onClick={() => setBlocked(new Set(list.map((t) => t.href)))}>
          Bloquear todas
        </Button>
      </div>

      <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
        <li className="flex items-center gap-3 py-2.5 text-[14.5px] text-label-2">
          <span className="flex-1">Início</span>
          <span className="text-[12px] text-label-3">sempre liberado</span>
        </li>
        {list.map((t) => {
          const on = !blocked.has(t.href);
          const Icon = t.icon;
          return (
            <li key={t.href}>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggle(t.href)}
                className="flex w-full items-center gap-3 py-2.5 text-left text-[14.5px]"
              >
                <Icon className={cn("size-4 shrink-0", on ? "text-label" : "text-label-3")} />
                <span className={cn("flex-1", !on && "text-label-3")}>
                  {t.label}
                  {t.phase && <span className="ml-2 text-[11.5px] text-label-3">em breve</span>}
                </span>
                {!on && <Lock className="size-3.5 text-label-3" />}
                <span className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-ink" : "bg-fill-2")}>
                  <span className={cn("absolute top-0.5 size-5 rounded-full bg-canvas shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex items-center justify-between gap-2">
        <span className="text-[13px] text-label-2">
          {open + 1} de {list.length + 1} liberadas
        </span>
        <span className="flex gap-2">
          <Button type="button" variant="plain" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Salvar
          </Button>
        </span>
      </div>
    </form>
  );
}
