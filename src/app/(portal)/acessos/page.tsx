"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Eye, EyeOff, KeyRound, Lock, LockOpen, Plus, Shuffle, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { supabase } from "@/lib/supabase/client";
import type { Client, Role } from "@/lib/types";
import { RemoveClient } from "@/components/client-form";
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

/**
 * Funções do banco (supabase/migrations/0004_acessos.sql). Só a agência consegue usá-las:
 * o próprio banco confere, então nenhuma chave secreta fica no site.
 */
async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase().rpc(fn, args);
  if (error) throw new Error(error.message || "Não foi possível concluir.");
  return data as T;
}

interface AccessRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  client_id: string | null;
  title: string | null;
  color: string;
  blocked: boolean;
  last_sign_in_at: string | null;
}

const api = {
  list: async (): Promise<{ users: Access[] }> => ({
    users: (await rpc<AccessRow[]>("access_list")).map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      clientId: r.client_id ?? undefined,
      title: r.title ?? undefined,
      color: r.color,
      blocked: r.blocked,
      lastSignInAt: r.last_sign_in_at,
    })),
  }),
  create: (p: { name: string; username: string; password: string; role: Role; clientId?: string; title: string }) =>
    rpc("access_create", { p_username: p.username, p_password: p.password, p_name: p.name, p_role: p.role, p_client: p.clientId ?? null, p_title: p.title }),
  block: (id: string, block: boolean) => rpc("access_block", { p_id: id, p_block: block }),
  password: (id: string, password: string) => rpc("access_set_password", { p_id: id, p_password: password }),
  current: (id: string) => rpc<string | null>("access_get_password", { p_id: id }),
  remove: (id: string) => rpc("access_delete", { p_id: id }),
};

/** O login é o que vem antes do "@" do e-mail interno. */
const usernameOf = (email: string) => email.split("@")[0];

/** Senha fácil de ditar: sem letras parecidas (l/1, O/0). */
function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const buf = new Uint32Array(12);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => chars[n % chars.length]).join("");
}

/** Sugere um usuário a partir do nome: "Juliana Prado" -> "juliana.prado". */
const suggestUsername = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 32);

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : null;

async function copy(text: string, ok: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(ok);
  } catch {
    toast.error("Não foi possível copiar.");
  }
}

function accessText(origin: string, p: { name: string; username: string; password?: string; brand?: string }) {
  return [
    `Olá, ${p.name.split(" ")[0]}! Seu acesso ao The Frame${p.brand ? `, a área da ${p.brand},` : ""} está pronto.`,
    "",
    `Site: ${origin}`,
    `Usuário: ${p.username}`,
    p.password ? `Senha: ${p.password}` : "Senha: a que combinamos",
  ].join("\n");
}

function Acessos() {
  const { db, me, mode } = useStore();
  const remote = mode !== "local";
  const [list, setList] = useState<Access[] | null>(null);
  // false = fechado; "agency" ou id do cliente = abre já com a empresa escolhida.
  const [creating, setCreating] = useState<false | { role: Role; clientId?: string }>(false);
  const [changing, setChanging] = useState<Access | null>(null);
  const [deleting, setDeleting] = useState<Access | null>(null);
  const [removing, setRemoving] = useState<Client | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const loading = remote && list === null;

  const fetchList = useCallback(
    () =>
      api.list().catch((e) => {
        toast.error("Não foi possível carregar os acessos", { description: e instanceof Error ? e.message : undefined });
        return null;
      }),
    []
  );

  /** Recarrega depois de criar, bloquear ou trocar senha. */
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

  const groups: { key: string; title: string; people: Access[]; client?: Client }[] = [
    { key: "agency", title: "Agência", people: people.filter((p) => p.role === "agency") },
    ...db.clients.map((c) => ({ key: c.id, title: c.name, client: c, people: people.filter((p) => p.role === "client" && p.clientId === c.id) })),
  ];

  const brandOf = (p: Pick<Access, "role" | "clientId">) => (p.role === "client" ? db.clients.find((c) => c.id === p.clientId)?.name : undefined);

  const toggle = async (p: Access) => {
    setBusyId(p.id);
    try {
      await api.block(p.id, !p.blocked);
      toast.success(p.blocked ? `${p.name} pode entrar de novo.` : `Acesso de ${p.name} bloqueado.`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Acessos"
        subtitle="Você cria o usuário e a senha de cada pessoa. Ninguém se cadastra sozinho e nenhum e-mail é enviado."
        actions={
          <Button size="sm" variant="primary" onClick={() => setCreating({ role: "client" })} disabled={!remote}>
            <Plus /> Novo acesso
          </Button>
        }
      />

      {!remote && (
        <p className="mb-8 border-l-2 border-hairline pl-4 text-[14px] text-label-2">
          Criar, bloquear e trocar senhas funciona quando o The Frame está ligado ao Supabase. Aqui você vê as pessoas de exemplo.
        </p>
      )}

      {loading ? (
        <p className="text-[14px] text-label-2">Carregando acessos…</p>
      ) : (
        <div className="space-y-10">
          {groups.map((g) => (
            <Group
              key={g.key}
              title={`${g.title} · ${g.people.length}`}
              action={
                <span className="flex items-center gap-4">
                  {remote && (
                    <button
                      type="button"
                      onClick={() => setCreating(g.client ? { role: "client", clientId: g.client.id } : { role: "agency" })}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-label-2 transition-colors hover:text-label"
                    >
                      <UserPlus className="size-3.5" /> Adicionar pessoa
                    </button>
                  )}
                  {g.client && (
                    <button
                      type="button"
                      onClick={() => setRemoving(g.client!)}
                      className="inline-flex items-center gap-1.5 text-[12.5px] text-label-3 transition-colors hover:text-danger"
                    >
                      <Trash2 className="size-3.5" /> Remover cliente
                    </button>
                  )}
                </span>
              }
            >
              {g.people.length === 0 ? (
                <div className="flex items-center justify-between gap-4 px-1 py-4">
                  <p className="text-[14px] text-label-3">Ninguém com acesso ainda.</p>
                  {remote && (
                    <Button size="sm" variant="secondary" onClick={() => setCreating(g.client ? { role: "client", clientId: g.client.id } : { role: "agency" })}>
                      <UserPlus /> Adicionar a primeira pessoa
                    </Button>
                  )}
                </div>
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
                        usuário <span className="font-mono text-[12.5px] text-label">{usernameOf(p.email)}</span>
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
                      <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto">
                        <Button
                          size="sm"
                          variant="plain"
                          title="Copiar site e usuário"
                          onClick={() => copy(accessText(window.location.origin, { name: p.name, username: usernameOf(p.email), brand: brandOf(p) }), "Dados de acesso copiados.")}
                        >
                          <Copy /> Copiar
                        </Button>
                        <Button size="sm" variant="plain" onClick={() => setChanging(p)}>
                          <KeyRound /> Senha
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
                        {p.id !== me?.id && (
                          <Button size="sm" variant="plain" title={`Excluir o acesso de ${p.name}`} onClick={() => setDeleting(p)} className="hover:text-danger">
                            <Trash2 /> Excluir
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
        key={creating ? `${creating.role}-${creating.clientId ?? ""}` : "fechado"}
        open={!!creating}
        preset={creating || undefined}
        onClose={() => setCreating(false)}
        onCreated={async (p) => {
          setCreating(false);
          await copy(accessText(window.location.origin, { ...p, brand: brandOf(p) }), "Acesso criado. Site, usuário e senha copiados para você enviar.");
          await load();
        }}
      />
      <ChangePassword person={changing} onClose={() => setChanging(null)} />
      <DeleteAccess
        person={deleting}
        brand={deleting ? brandOf(deleting) : undefined}
        onClose={() => setDeleting(null)}
        onDeleted={async () => {
          setDeleting(null);
          await load();
        }}
      />
      <RemoveClient
        client={removing}
        onClose={() => {
          setRemoving(null);
          if (remote) setTimeout(() => void load(), 1200);
        }}
      />
    </>
  );
}

/** Campo de senha com botão para gerar uma senha forte. */
function PasswordInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-2">
      <input className={`${inputCls} font-mono`} type="text" autoComplete="new-password" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} required minLength={8} maxLength={72} />
      <Button type="button" size="md" variant="secondary" onClick={() => onChange(randomPassword())} title="Gerar senha forte">
        <Shuffle /> Gerar
      </Button>
    </div>
  );
}

/** Excluir acesso: a pessoa deixa de entrar e some da lista. O conteúdo do cliente continua. */
function DeleteAccess({ person, brand, onClose, onDeleted }: { person: Access | null; brand?: string; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!person) return null;
  const confirm = async () => {
    setBusy(true);
    try {
      await api.remove(person.id);
      toast.success(`Acesso de ${person.name} excluído.`);
      onDeleted();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível excluir.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Excluir acesso · ${person.name}`}
      size="sm"
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={confirm} disabled={busy}>
            <Trash2 /> {busy ? "Excluindo…" : "Excluir acesso"}
          </Button>
        </>
      }
    >
      <p className="text-[14.5px] leading-relaxed text-label-2">
        <strong className="text-label">{person.name}</strong> (usuário <span className="font-mono text-label">{usernameOf(person.email)}</span>) não vai mais conseguir entrar
        {brand ? ` na área da ${brand}` : ""}. Os posts, aprovações e comentários continuam.
      </p>
      <p className="mt-3 text-[13px] text-label-3">Se for só por um tempo, prefira Bloquear: dá para liberar depois.</p>
    </Modal>
  );
}

function NewAccess({
  open,
  preset,
  onClose,
  onCreated,
}: {
  open: boolean;
  preset?: { role: Role; clientId?: string };
  onClose: () => void;
  onCreated: (p: { name: string; username: string; password: string; role: Role; clientId?: string }) => void;
}) {
  const { db, client } = useStore();
  const [role, setRole] = useState<Role>(preset?.role ?? "client");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [password, setPassword] = useState(randomPassword);
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState(preset?.clientId ?? client?.id ?? db.clients[0]?.id ?? "");
  const fixedBrand = preset?.role === "client" && preset.clientId ? db.clients.find((c) => c.id === preset.clientId)?.name : undefined;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setName("");
    setUsername("");
    setUsernameTouched(false);
    setPassword(randomPassword());
    setTitle("");
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const cid = role === "client" ? clientId : undefined;
      await api.create({ name, username, password, role, clientId: cid, title });
      onCreated({ name: name.trim(), username: username.trim().toLowerCase(), password, role, clientId: cid });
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
      title={fixedBrand ? `Novo acesso · ${fixedBrand}` : preset?.role === "agency" && preset ? "Novo acesso · Agência" : "Novo acesso"}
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
        {!fixedBrand && (
          <Segmented
            options={[
              { value: "client", label: "Cliente" },
              { value: "agency", label: "Equipe da agência" },
            ]}
            value={role}
            onChange={setRole}
          />
        )}
        {role === "client" && !fixedBrand && (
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
          <input
            className={inputCls}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!usernameTouched) setUsername(suggestUsername(e.target.value));
            }}
            required
            minLength={2}
            maxLength={80}
            placeholder="Nome da pessoa"
          />
        </Field>
        <Field label="Usuário" hint="Minúsculas, números, ponto ou hífen, sem espaço. É o que a pessoa digita para entrar.">
          <input
            className={`${inputCls} font-mono`}
            value={username}
            onChange={(e) => {
              setUsernameTouched(true);
              setUsername(e.target.value.toLowerCase().replace(/\s/g, ""));
            }}
            required
            pattern="[a-z0-9._\-]{3,32}"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="juliana.prado"
          />
        </Field>
        <Field label="Senha" hint="Mínimo de 8 caracteres. Use Gerar para uma senha forte.">
          <PasswordInput value={password} onChange={setPassword} />
        </Field>
        <Field label="Cargo (opcional)">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={role === "client" ? "Ex.: Marketing" : "Ex.: Designer"} />
        </Field>
        {error && (
          <p className="text-[13.5px] text-danger" role="alert">
            {error}
          </p>
        )}
        <p className="text-[12.5px] text-label-3">Ao criar, site, usuário e senha são copiados para você mandar à pessoa. Depois a senha fica em Senha, para ver ou trocar.</p>
      </form>
    </Modal>
  );
}

/** Senha de uma pessoa: mostra a atual (guardada no cofre) e permite trocar. */
function ChangePassword({ person, onClose }: { person: Access | null; onClose: () => void }) {
  if (!person) return null;
  return <PasswordPanel key={person.id} person={person} onClose={onClose} />;
}

function PasswordPanel({ person, onClose }: { person: Access; onClose: () => void }) {
  const { db } = useStore();
  // undefined = carregando; null = não guardada (acesso criado antes do cofre).
  const [current, setCurrent] = useState<string | null | undefined>(undefined);
  const [show, setShow] = useState(false);
  const [password, setPassword] = useState(randomPassword);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const brand = person.role === "client" ? db.clients.find((c) => c.id === person.clientId)?.name : undefined;

  useEffect(() => {
    let alive = true;
    api.current(person.id).then(
      (v) => alive && setCurrent(v),
      () => alive && setCurrent(null)
    );
    return () => {
      alive = false;
    };
  }, [person.id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.password(person.id, password);
      await copy(accessText(window.location.origin, { name: person.name, username: usernameOf(person.email), password, brand }), `Senha de ${person.name} trocada e copiada.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível trocar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Senha · ${person.name}`}
      size="sm"
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Fechar
          </Button>
          <Button variant="primary" type="submit" form="nova-senha" disabled={busy}>
            {busy ? "Salvando…" : "Trocar senha"}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-[0.1em] text-label-2 uppercase">Senha atual</p>
          {current === undefined ? (
            <p className="text-[14px] text-label-3">Carregando…</p>
          ) : current === null ? (
            <p className="text-[13.5px] leading-relaxed text-label-2">
              Não registrada: este acesso foi criado antes de o The Frame guardar senhas. Defina uma nova abaixo e ela passa a aparecer aqui.
            </p>
          ) : (
            <div className="flex items-center gap-2">
              <span className="flex h-10 min-w-0 flex-1 items-center rounded-[4px] px-3.5 font-mono text-[15px] ring-1 ring-hairline ring-inset">
                {show ? current : "•".repeat(Math.min(current.length, 16))}
              </span>
              <Button type="button" variant="secondary" onClick={() => setShow((s) => !s)} aria-label={show ? "Esconder senha" : "Mostrar senha"}>
                {show ? <EyeOff /> : <Eye />} {show ? "Esconder" : "Ver"}
              </Button>
              <Button
                type="button"
                variant="plain"
                aria-label="Copiar dados de acesso"
                onClick={() => copy(accessText(window.location.origin, { name: person.name, username: usernameOf(person.email), password: current, brand }), "Site, usuário e senha copiados.")}
              >
                <Copy />
              </Button>
            </div>
          )}
        </div>
        <div className="h-px bg-hairline" />
        <form id="nova-senha" onSubmit={submit} className="space-y-5">
          <Field label="Trocar por uma nova" hint="A senha antiga deixa de funcionar na hora. Use Gerar para uma senha forte.">
            <PasswordInput value={password} onChange={setPassword} />
          </Field>
          {error && (
            <p className="text-[13.5px] text-danger" role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
    </Modal>
  );
}
