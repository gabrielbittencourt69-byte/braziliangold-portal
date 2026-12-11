"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Lock, LockOpen, Plus } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { supabase } from "@/lib/supabase/client";
import type { Role } from "@/lib/types";
import { USERNAME_DOMAIN } from "@/lib/utils";
import { AgencyOnly } from "@/components/shell";
import { Avatar, Button, Chip, Field, Group, Modal, PageHeader, Segmented, inputCls } from "@/components/kit";

interface Access {
  id: string;
  name: string;
  email: string;
  role: Role;
  clientId?: string;
  title?: string;
  color: string;
  blocked: boolean;
  lastSignInAt: string | null;
}

export default function AcessosPage() {
  return (
    <AgencyOnly>
      <Acessos />
    </AgencyOnly>
  );
}

/** Chama a rota do servidor com o token de quem está logado. */
async function api<T>(method: "GET" | "POST" | "PATCH", body?: unknown): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const res = await fetch("/api/acessos", {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error || "Não foi possível concluir.");
  return json as T;
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : null;

function Acessos() {
  const { db, me, mode } = useStore();
  const remote = mode !== "local";
  const [list, setList] = useState<Access[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const loading = remote && list === null;

  const fetchList = useCallback(
    () =>
      api<{ users: Access[] }>("GET").catch((e) => {
        toast.error("Não foi possível carregar os acessos", { description: e instanceof Error ? e.message : undefined });
        return null;
      }),
    []
  );

  /** Recarrega depois de criar ou bloquear. */
  const load = useCallback(async () => {
    const r = await fetchList();
    if (r) setList(r.users);
  }, [fetchList]);

  useEffect(() => {
    if (!remote) return;
    let alive = true;
    fetchList().then((r) => {
      if (alive) setList(r?.users ?? []);
    });
    return () => {
      alive = false;
    };
  }, [remote, fetchList]);

  // Sem Supabase, mostra as pessoas de exemplo só para leitura.
  const people: Access[] = useMemo(
    () =>
      remote
        ? list ?? []
        : db.users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, clientId: u.clientId, title: u.title, color: u.color, blocked: false, lastSignInAt: null })),
    [remote, list, db.users]
  );

  const groups = [
    { key: "agency", title: "Agência", people: people.filter((p) => p.role === "agency") },
    ...db.clients.map((c) => ({ key: c.id, title: c.name, people: people.filter((p) => p.role === "client" && p.clientId === c.id) })),
  ];

  const toggle = async (p: Access) => {
    setBusyId(p.id);
    try {
      await api("PATCH", { id: p.id, action: p.blocked ? "unblock" : "block" });
      toast.success(p.blocked ? `${p.name} pode entrar de novo.` : `Acesso de ${p.name} bloqueado.`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    } finally {
      setBusyId(null);
    }
  };

  const copyInvite = async (p: Access) => {
    const brand = p.role === "client" ? db.clients.find((c) => c.id === p.clientId)?.name : undefined;
    const text = `Olá, ${p.name.split(" ")[0]}! Seu acesso ao The Frame${brand ? `, a área da ${brand},` : ""} está pronto.\n\n1. Abra ${window.location.origin}/login\n2. Toque em "Link de acesso" e digite ${p.email}\n3. Abra o e-mail que chegar e toque no link para entrar.`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Convite copiado. Cole no WhatsApp ou e-mail da pessoa.");
    } catch {
      toast.error("Não foi possível copiar.");
    }
  };

  return (
    <>
      <PageHeader
        title="Acessos"
        subtitle="Quem entra no portal de cada cliente. A pessoa entra com o próprio e-mail, pela aba Link de acesso, sem senha."
        actions={
          <Button size="sm" variant="primary" onClick={() => setCreating(true)} disabled={!remote}>
            <Plus /> Novo acesso
          </Button>
        }
      />

      {!remote && (
        <p className="mb-8 border-l-2 border-hairline pl-4 text-[14px] text-label-2">
          Criar e bloquear acessos funciona quando o portal está ligado ao Supabase. Aqui você vê as pessoas de exemplo.
        </p>
      )}

      {loading ? (
        <p className="text-[14px] text-label-2">Carregando acessos…</p>
      ) : (
        <div className="space-y-10">
          {groups.map((g) => (
            <Group key={g.key} title={`${g.title} · ${g.people.length}`}>
              {g.people.length === 0 ? (
                <p className="px-1 py-4 text-[14px] text-label-3">Ninguém com acesso ainda.</p>
              ) : (
                g.people.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-hairline px-1 py-3.5 [&:not(:last-child)]:border-b">
                    <Avatar user={p} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">
                        {p.name}
                        {p.id === me?.id && <span className="ml-2 text-[12px] font-normal text-label-3">(você)</span>}
                      </p>
                      <p className="truncate text-[13px] text-label-2">
                        {p.email.endsWith(`@${USERNAME_DOMAIN}`) ? `usuário ${p.email.split("@")[0]}` : p.email}
                        {p.title ? ` · ${p.title}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.blocked ? (
                        <Chip tone="danger">Bloqueado</Chip>
                      ) : remote && !p.lastSignInAt ? (
                        <Chip>Nunca entrou</Chip>
                      ) : remote ? (
                        <span className="text-[12px] text-label-3">Último acesso {fmt(p.lastSignInAt)}</span>
                      ) : null}
                    </div>
                    {remote && (
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        <Button size="sm" variant="plain" onClick={() => copyInvite(p)} title="Copiar mensagem de convite">
                          <Copy /> Convite
                        </Button>
                        {p.id !== me?.id && (
                          <Button size="sm" variant={p.blocked ? "secondary" : "plain"} onClick={() => toggle(p)} disabled={busyId === p.id}>
                            {p.blocked ? (
                              <>
                                <LockOpen /> Liberar
                              </>
                            ) : (
                              <>
                                <Lock /> Bloquear
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </Group>
          ))}
        </div>
      )}

      <NewAccess
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={async (p) => {
          setCreating(false);
          await load();
          await copyInvite(p);
        }}
      />
    </>
  );
}

function NewAccess({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (p: Access) => void }) {
  const { db, client } = useStore();
  const [role, setRole] = useState<Role>("client");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState(client?.id ?? db.clients[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setName("");
    setEmail("");
    setTitle("");
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api<{ id: string }>("POST", { name, email, role, clientId: role === "client" ? clientId : undefined, title });
      toast.success(`Acesso de ${name.trim()} criado.`);
      onCreated({ id: r.id, name: name.trim(), email: email.trim().toLowerCase(), role, clientId: role === "client" ? clientId : undefined, title, color: "", blocked: false, lastSignInAt: null });
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível criar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo acesso"
      size="sm"
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="novo-acesso" disabled={busy}>
            {busy ? "Criando…" : "Criar acesso"}
          </Button>
        </>
      }
    >
      <form id="novo-acesso" onSubmit={submit} className="space-y-5">
        <Segmented
          options={[
            { value: "client", label: "Cliente" },
            { value: "agency", label: "Equipe da agência" },
          ]}
          value={role}
          onChange={setRole}
        />
        {role === "client" && (
          <Field label="Cliente">
            <select className={inputCls} value={clientId} onChange={(e) => setClientId(e.target.value)}>
              {db.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Nome">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} placeholder="Nome da pessoa" />
        </Field>
        <Field label="E-mail" hint="É por ele que a pessoa recebe o link para entrar.">
          <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="pessoa@empresa.com.br" />
        </Field>
        <Field label="Cargo (opcional)">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={role === "client" ? "Ex.: Marketing" : "Ex.: Designer"} />
        </Field>
        {error && (
          <p className="text-[13.5px] text-danger" role="alert">
            {error}
          </p>
        )}
        <p className="text-[12.5px] text-label-3">Depois de criar, a mensagem de convite é copiada para você enviar à pessoa.</p>
      </form>
    </Modal>
  );
}
