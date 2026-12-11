"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { DEFAULT_AI_LIMIT, monthCount, type Client } from "@/lib/types";
import { Button, Field, Modal, Segmented, inputCls } from "@/components/kit";

/** Situação do ImageFrame de um cliente, para mostrar em listas. */
export function imageFrameStatus(client: Client, used: number) {
  if (client.aiEnabled === false) return { label: "Bloqueado", blocked: true };
  return { label: `${used}/${client.aiLimit ?? DEFAULT_AI_LIMIT} este mês`, blocked: false };
}

/** Agência: liberar ou bloquear o ImageFrame de um cliente e definir quantas imagens por mês. */
export function ImageFrameSettings({ client, onClose }: { client: Client | null; onClose: () => void }) {
  return (
    <Modal open={!!client} onClose={onClose} title={client ? `ImageFrame · ${client.name}` : "ImageFrame"} size="sm">
      {client && <Form key={client.id} client={client} onClose={onClose} />}
    </Modal>
  );
}

function Form({ client, onClose }: { client: Client; onClose: () => void }) {
  const { db, setImageFrame } = useStore();
  const [enabled, setEnabled] = useState(client.aiEnabled !== false);
  const [limit, setLimit] = useState(String(client.aiLimit ?? DEFAULT_AI_LIMIT));
  const used = monthCount(db.creations, client.id);
  const n = Number(limit);
  const valid = Number.isInteger(n) && n >= 0 && n <= 10000;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        try {
          setImageFrame(client.id, { enabled, limit: n });
          toast.success(enabled ? `ImageFrame liberado: ${n} imagens por mês.` : "ImageFrame bloqueado para este cliente.");
          onClose();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
        }
      }}
      className="space-y-5"
    >
      <Field label="Acesso do cliente">
        <Segmented
          options={[
            { value: "on", label: "Liberado" },
            { value: "off", label: "Bloqueado" },
          ]}
          value={enabled ? "on" : "off"}
          onChange={(v) => setEnabled(v === "on")}
        />
      </Field>
      <Field label="Imagens por mês" hint="Conta pedidos e revisões feitos pelo cliente. Pedidos que falharam não contam. A agência não tem limite.">
        <input type="number" min={0} max={10000} step={1} inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value)} disabled={!enabled} className={inputCls} />
      </Field>
      <p className="text-[13.5px] text-label-2">
        Usadas este mês: <b className="text-label">{used}</b>
        {enabled && valid && ` de ${n}`}.
        {!enabled && " Com o bloqueio, o cliente vê o ImageFrame, mas não consegue pedir imagens."}
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="plain" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" disabled={!valid}>
          Salvar
        </Button>
      </div>
    </form>
  );
}
