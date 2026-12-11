"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import type { Client } from "@/lib/types";
import { Button, Field, Modal, inputCls } from "@/components/kit";
import { Logotype } from "@/components/logotype";

/** Cadastro de cliente: nome, Instagram, segmento e as cores da marca (usadas no portal e no carregamento). */
export function ClientForm({ onDone, onCancel }: { onDone: (id: string) => void; onCancel?: () => void }) {
  const { saveClient } = useStore();
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [segment, setSegment] = useState("");
  const [brandColor, setBrandColor] = useState("#1f2a44");
  const [accentColor, setAccentColor] = useState("#c8a96a");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) return setError("Informe o nome do cliente.");
    try {
      const id = saveClient({
        name: n,
        handle: handle.trim().replace(/^@/, "").toLowerCase(),
        segment: segment.trim(),
        brandColor,
        accentColor,
      });
      onDone(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível cadastrar.");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {/* Prévia da tela de carregamento do cliente */}
      <div className="flex h-24 flex-col justify-end rounded-[4px] p-4" style={{ background: brandColor }}>
        <span className="font-mono text-[10px] tracking-[0.18em] uppercase" style={{ color: accentColor }}>
          {segment || "Segmento"}
        </span>
        <Logotype text={name || "Nome do cliente"} className="mt-1 block truncate text-[13px] text-white" />
      </div>
      <Field label="Nome do cliente">
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="Ex.: Ateliê Aurora" />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Instagram">
          <input className={inputCls} value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={40} placeholder="@perfil" autoCapitalize="none" spellCheck={false} />
        </Field>
        <Field label="Segmento">
          <input className={inputCls} value={segment} onChange={(e) => setSegment(e.target.value)} maxLength={40} placeholder="Ex.: Moda feminina" />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Cor principal">
          <ColorInput value={brandColor} onChange={setBrandColor} />
        </Field>
        <Field label="Cor de destaque">
          <ColorInput value={accentColor} onChange={setAccentColor} />
        </Field>
      </div>
      {error && (
        <p className="text-[13.5px] text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <Button type="button" variant="plain" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" variant="primary">
          Cadastrar cliente
        </Button>
      </div>
    </form>
  );
}

/** Confirmação forte: apagar um cliente não tem volta, então pede o nome digitado. */
export function RemoveClient({ client, onClose }: { client: Client | null; onClose: () => void }) {
  const { db, removeClient } = useStore();
  const [typed, setTyped] = useState("");
  if (!client) return null;
  const people = db.users.filter((u) => u.role === "client" && u.clientId === client.id).length;
  const posts = db.posts.filter((p) => p.clientId === client.id).length;
  const ok = typed.trim().toLowerCase() === client.name.trim().toLowerCase();
  const close = () => {
    setTyped("");
    onClose();
  };
  return (
    <Modal
      open
      onClose={close}
      title={`Remover ${client.name}`}
      size="sm"
      footer={
        <>
          <Button variant="plain" onClick={close}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            disabled={!ok}
            onClick={() => {
              removeClient(client.id);
              toast.success(`${client.name} foi removido.`);
              close();
            }}
          >
            <Trash2 /> Remover para sempre
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-[14.5px] leading-relaxed text-label-2">
          Isto apaga <strong className="text-label">{client.name}</strong> e tudo dele: {posts} {posts === 1 ? "post" : "posts"}, catálogo, produtos, molduras, pedidos e{" "}
          <strong className="text-label">
            {people} {people === 1 ? "acesso" : "acessos"} de login
          </strong>
          . Não dá para desfazer.
        </p>
        <Field label={`Digite "${client.name}" para confirmar`}>
          <input className={inputCls} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
        </Field>
      </div>
    </Modal>
  );
}

function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-[4px] border border-hairline bg-transparent p-0.5" />
      <input
        className={`${inputCls} font-mono`}
        value={value}
        onChange={(e) => /^#[0-9a-f]{0,6}$/i.test(e.target.value) && onChange(e.target.value)}
        maxLength={7}
        spellCheck={false}
      />
    </div>
  );
}
