"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, Mail, MessageCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmt, relative } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Button, Empty, Group, PageHeader, Segmented } from "@/components/kit";
import type { AppNotification } from "@/lib/types";

export default function NotificacoesPage() {
  const { db, me, client, markRead } = useStore();
  const [tab, setTab] = useState<"minhas" | "envios">("minhas");
  if (!me || !client) return null;
  const mine = db.notifications.filter((n) => n.userId === me.id);
  const clientUsers = new Set(db.users.filter((u) => u.role === "client" && u.clientId === client.id).map((u) => u.id));
  const sent = db.notifications.filter((n) => n.clientId === client.id && clientUsers.has(n.userId));
  const isAgency = me.role === "agency";

  const Item = ({ n, showMessage }: { n: AppNotification; showMessage?: boolean }) => (
    <div className={cn("flex gap-3 border-hairline px-4 py-3.5 [&:not(:first-child)]:border-t", !n.read && !showMessage && "bg-fill/60")}>
      <span className={cn("mt-2 size-2 shrink-0 rounded-full", n.read || showMessage ? "bg-transparent" : "bg-lime ring-1 ring-black/10")} />
      <div className="min-w-0 flex-1">
        <Link href={n.href} onClick={() => markRead(n.id)} className="block">
          <p className="text-[15px] font-medium">{n.title}</p>
          <p className="text-[14px] text-label-2">{n.body}</p>
        </Link>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-label-3">
          <span title={fmt.full(n.createdAt)}>{relative(n.createdAt)}</span>
          {n.channels.includes("email") && (
            <span className="inline-flex items-center gap-1">
              <Mail className="size-3" /> E-mail
            </span>
          )}
          {n.channels.includes("whatsapp") && (
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="size-3" /> WhatsApp
            </span>
          )}
        </p>
        {showMessage && n.magicToken && (
          <div className="mt-2.5 rounded-[4px] bg-fill p-3 text-[13px]">
            <p className="text-label-2">Mensagem para {db.users.find((u) => u.id === n.userId)?.name}:</p>
            <p className="mt-1">
              {n.title}. {n.body} Aprove ou comente em um toque:{" "}
              <span className="break-all text-brand">{typeof window !== "undefined" ? window.location.origin : ""}/m/{n.magicToken.slice(0, 10)}…</span>
            </p>
            <Link href={`/m/${n.magicToken}`} className="mt-2 inline-block">
              <Button size="sm">Testar link (entra como o cliente)</Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Notificações"
        actions={
          tab === "minhas" &&
          mine.some((n) => !n.read) && (
            <Button size="sm" variant="plain" onClick={() => markRead()}>
              Marcar todas como lidas
            </Button>
          )
        }
      />
      {isAgency && (
        <Segmented
          className="mb-6"
          value={tab}
          onChange={setTab}
          options={[
            { value: "minhas", label: "Para mim" },
            { value: "envios", label: `Enviadas a ${client.name}` },
          ]}
        />
      )}
      {tab === "minhas" ? (
        <Group>{mine.length ? mine.map((n) => <Item key={n.id} n={n} />) : <Empty icon={<Bell />} title="Nenhuma notificação" />}</Group>
      ) : (
        <>
          <p className="mb-3 px-1 text-[14px] text-label-2">
            O cliente vê estes avisos no portal na hora. O envio por e-mail e WhatsApp, com link de acesso rápido, é ligado na Fase 3 (Integrações).
          </p>
          <Group>{sent.length ? sent.map((n) => <Item key={n.id} n={n} showMessage />) : <Empty title="Nada enviado ainda" text="Mova um card para Aprovação do cliente para gerar um aviso." />}</Group>
        </>
      )}
    </>
  );
}

