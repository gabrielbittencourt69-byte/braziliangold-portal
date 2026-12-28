"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { EntryLoader } from "@/components/route-loader";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Check, ChevronsUpDown, LayoutGrid, Lock, LogOut, Monitor, Moon, MoreHorizontal, RotateCcw, Sun, Link2 } from "lucide-react";
import { toast } from "sonner";
import { cn, USERNAME_DOMAIN } from "@/lib/utils";
import { Logotype } from "@/components/logotype";
import { ClientForm } from "@/components/client-form";
import { ALWAYS_OPEN, NAV, TAB_BAR, tabBlocked, type NavItem } from "@/lib/nav";
import { useNow, useStore } from "@/lib/store";
import { addDays, relative, ymd } from "@/lib/dates";
import { Avatar, Empty, IconButton, Modal } from "./kit";
import type { Client } from "@/lib/types";

function useClickOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const h = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOut();
    };
    document.addEventListener("pointerdown", h);
    return () => document.removeEventListener("pointerdown", h);
  }, [ref, onOut, active]);
}

export function Popover({ open, onClose, children, className }: { open: boolean; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, onClose, open);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          initial={{ opacity: 0, scale: 0.96, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: -2 }}
          transition={{ duration: 0.16 }}
          className={cn("absolute z-40 overflow-hidden rounded-[4px] border border-hairline bg-elevated shadow-[var(--shadow-float)]", className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Marca do cliente no menu e no topo: o mesmo letreiro em texto da tela de carregamento. */
export function Wordmark({ client, className }: { client: Client; className?: string }) {
  return <Logotype text={client.logoText || client.name} className={cn("block truncate text-[11px] text-label", className)} />;
}

function usePending() {
  const { posts } = useStore();
  return posts.filter((p) => p.status === "aguardando").length;
}

/** Pedidos de arte ainda não vistos pela agência (situação "novo") do cliente atual. */
function useNewRequests() {
  const { db, client } = useStore();
  return db.requests.filter((r) => r.clientId === client?.id && r.status === "novo").length;
}

/** Tarefas do cliente atual: se existem e quantas pedem atenção (atrasadas ou para os próximos 7 dias). */
function useTasks() {
  const { db, client } = useStore();
  const now = useNow(60_000);
  const tasks = db.tasks.filter((t) => t.clientId === client?.id);
  const limit = ymd(addDays(new Date(now), 7));
  return { hasTasks: tasks.length > 0, dueTasks: tasks.filter((t) => !t.doneAt && t.due <= limit).length };
}

/** Página mestre do administrador (todos os clientes). */
const MASTER = "/geral";

function ClientSwitcher() {
  const { db, client, switchClient, can } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (!client) return null;
  const onMaster = pathname === MASTER;
  if (!can("clients.all")) {
    return (
      <div className="px-2 py-1.5">
        <Wordmark client={client} />
        <p className="mt-1.5 text-[12px] text-label-2">@{client.handle}</p>
      </div>
    );
  }
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left transition-colors hover:bg-fill"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <div className="min-w-0 flex-1">
          {onMaster ? (
            <>
              <Logotype text="The Frame" className="block truncate text-[11px] text-label" />
              <p className="mt-1.5 truncate text-[12px] text-label-2">Visão geral · todos os clientes</p>
            </>
          ) : (
            <>
              <Wordmark client={client} />
              <p className="mt-1.5 truncate text-[12px] text-label-2">@{client.handle}</p>
            </>
          )}
        </div>
        <ChevronsUpDown className="size-4 text-label-3" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="top-full left-0 mt-1 w-64 p-1.5">
        <button
          onClick={() => {
            router.push(MASTER);
            setOpen(false);
          }}
          className="flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left hover:bg-fill"
        >
          <LayoutGrid className="size-3.5 text-label" />
          <span className="flex-1 truncate text-[14px] font-medium">Visão geral</span>
          {onMaster && <Check className="size-4 text-label" />}
        </button>
        <div className="my-1 h-px bg-hairline" />
        <p className="px-2.5 pt-1.5 pb-1 text-[12px] text-label-2">Clientes da agência</p>
        {db.clients.map((c) => {
          const pend = db.posts.filter((p) => p.clientId === c.id && p.status === "aguardando").length;
          return (
            <button
              key={c.id}
              onClick={() => {
                switchClient(c.id);
                setOpen(false);
                if (onMaster) router.push("/inicio");
              }}
              className="flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left hover:bg-fill"
            >
              <span className="size-3 rounded-full" style={{ background: c.brandColor }} />
              <span className="flex-1 truncate text-[14px]">{c.name}</span>
              {pend > 0 && <span className="text-[12px] text-label-2 tabular-nums">{pend}</span>}
              {!onMaster && c.id === client.id && <Check className="size-4 text-label" />}
            </button>
          );
        })}
      </Popover>
    </div>
  );
}

/** Item do menu como palavra: ativo em destaque, demais em cinza ("Início. Calendário."). */
function NavLink({ item, active, count, large, locked }: { item: NavItem; active: boolean; count: number; large?: boolean; locked?: boolean }) {
  return (
    <Link
      href={item.href}
      className={cn(
        "group flex items-baseline gap-2 py-[3px] font-medium tracking-[-0.02em] transition-colors",
        large ? "text-[19px] leading-[1.25]" : "text-[14px] leading-[1.5]",
        active ? "text-label" : "text-label-3 hover:text-label-2"
      )}
    >
      <span className="truncate">
        {item.label}
        {/* O ponto da aba ativa leva a cor de destaque da marca do cliente. */}
        <span className={cn(active ? "text-[var(--brand-accent)]" : "text-transparent group-hover:text-label-3")}>.</span>
      </span>
      {count > 0 && <sup className="text-[11px] font-medium text-label tabular-nums">{count}</sup>}
      {/* Só a agência vê: aba bloqueada para o cliente selecionado. */}
      {locked && <Lock className="size-3 shrink-0 self-center text-label-3" aria-label="Bloqueada para o cliente" />}
      {item.phase && <span className="micro ml-auto !text-[9px] !text-label-3">Em breve</span>}
    </Link>
  );
}

function UserMenu({ compact }: { compact?: boolean }) {
  const { me, logout, resetDemo, session, mode } = useStore();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (!me) return null;
  const themes = [
    { v: "light", label: "Claro", icon: Sun },
    { v: "dark", label: "Escuro", icon: Moon },
    { v: "system", label: "Automático", icon: Monitor },
  ];
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn("flex items-center gap-2.5 rounded-[4px] text-left transition-colors hover:bg-fill", compact ? "p-1" : "w-full px-2 py-2")}
        aria-label="Conta e preferências"
      >
        <Avatar user={me} size={compact ? 30 : 32} />
        {!compact && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-medium">{me.name}</p>
            <p className="truncate text-[12px] text-label-2">{me.role === "agency" ? "Agência" : "Cliente"}</p>
          </div>
        )}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className={cn("w-64 p-1.5", compact ? "top-full right-0 mt-2" : "bottom-full left-0 mb-2")}>
        <div className="px-2.5 py-2">
          <p className="text-[14px] font-medium">{me.name}</p>
          <p className="text-[12px] text-label-2">{me.email.endsWith(`@${USERNAME_DOMAIN}`) ? me.email.split("@")[0] : me.email}</p>
          {session?.via === "link" && (
            <p className="mt-1.5 inline-flex items-center gap-1 text-[12px] text-label-2">
              <Link2 className="size-3" /> Entrou pelo link de acesso rápido
            </p>
          )}
        </div>
        <div className="my-1 h-px bg-hairline" />
        <p className="px-2.5 pt-1 pb-1 text-[12px] text-label-2">Aparência</p>
        <div className="grid grid-cols-3 gap-1 px-1 pb-1">
          {themes.map((t) => (
            <button
              key={t.v}
              onClick={() => setTheme(t.v)}
              className={cn("flex flex-col items-center gap-1 rounded-[4px] py-2 text-[12px]", theme === t.v ? "bg-fill-2 text-label" : "text-label-2 hover:bg-fill")}
            >
              <t.icon className="size-4" />
              {t.label}
            </button>
          ))}
        </div>
        <div className="my-1 h-px bg-hairline" />
        {mode === "local" && (
          <button
            onClick={async () => {
              await resetDemo();
              setOpen(false);
              toast.success("Dados de exemplo restaurados");
            }}
            className="flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-[14px] hover:bg-fill"
          >
            <RotateCcw className="size-4 text-label-2" /> Restaurar dados de exemplo
          </button>
        )}
        <button
          onClick={() => {
            logout();
            router.replace("/login");
          }}
          className="flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-[14px] text-danger hover:bg-fill"
        >
          <LogOut className="size-4" /> Sair
        </button>
      </Popover>
    </div>
  );
}

function Bell_() {
  const { db, me, markRead } = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const mine = useMemo(() => db.notifications.filter((n) => n.userId === me?.id), [db.notifications, me]);
  const unread = mine.filter((n) => !n.read).length;
  return (
    <div className="relative">
      <IconButton
        label={unread ? `Notificações, ${unread} não lidas` : "Notificações"}
        onClick={() => {
          if (window.matchMedia("(max-width: 640px)").matches) router.push("/notificacoes");
          else setOpen((o) => !o);
        }}
      >
        <Bell strokeWidth={1.8} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-4 rounded-full bg-ink px-1 text-center text-[10px] leading-4 font-medium text-on-ink tabular-nums ring-2 ring-canvas">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </IconButton>
      <Popover open={open} onClose={() => setOpen(false)} className="top-full right-0 mt-2 w-[380px]">
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
          <p className="text-[15px] font-semibold">Notificações</p>
          {unread > 0 && (
            <button className="text-[13px] text-label-2 hover:text-label" onClick={() => markRead()}>
              Marcar todas como lidas
            </button>
          )}
        </div>
        <div className="max-h-[420px] overflow-y-auto">
          {mine.length === 0 && <Empty title="Nada por aqui" text="Você será avisado quando algo precisar da sua atenção." />}
          {mine.slice(0, 8).map((n) => (
            <Link
              key={n.id}
              href={n.href}
              onClick={() => {
                markRead(n.id);
                setOpen(false);
              }}
              className="flex gap-3 border-t border-hairline px-4 py-3 hover:bg-fill"
            >
              <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-lime ring-1 ring-black/10")} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium">{n.title}</p>
                <p className="line-clamp-2 text-[13px] text-label-2">{n.body}</p>
                <p className="mt-0.5 text-[12px] text-label-3">{relative(n.createdAt)}</p>
              </div>
            </Link>
          ))}
        </div>
        <Link href="/notificacoes" onClick={() => setOpen(false)} className="block border-t border-hairline px-4 py-2.5 text-center text-[14px] font-medium hover:bg-fill">
          Ver todas
        </Link>
      </Popover>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { session, me, client, db } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const pending = usePending();
  const newRequests = useNewRequests();
  const { hasTasks, dueTasks } = useTasks();
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!session) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [session, router, pathname]);

  // Cor da marca no documento inteiro (modais e toasts ficam fora do shell).
  const brand = client?.brandColor;
  useEffect(() => {
    if (!brand) return;
    document.documentElement.style.setProperty("--brand", brand);
    return () => {
      document.documentElement.style.removeProperty("--brand");
    };
  }, [brand]);

  // Agência sem nenhum cliente (ex.: removeu todos): pede o primeiro cadastro em vez de tela vazia.
  if (session && me?.role === "agency" && !client) return <FirstClient />;
  if (!session || !me || !client) return null;

  const isAgency = me.role === "agency";
  // Mesmo menu para os dois lados, com o nome de cada lado (Pedido no cliente, Pedidos na agência).
  const nav = NAV.map((i) => (isAgency && i.agencyLabel ? { ...i, label: i.agencyLabel } : i));
  const countFor = (i: NavItem) => (i.badge === "approvals" ? pending : i.badge === "tasks" ? dueTasks : i.badge === "requests" && isAgency ? newRequests : 0);
  // Abas que a agência ainda não liberou para este cliente: somem do menu do cliente;
  // a agência continua vendo tudo, com um cadeado nas bloqueadas.
  const blocked = client.blockedTabs ?? [];
  const isLocked = (href: string) => tabBlocked(blocked, href);
  const items = nav.filter((i) => (i.needsTasks && !hasTasks ? false : isAgency ? true : !i.agencyOnly && !isLocked(i.href)));
  const main = items.filter((i) => !i.agencyOnly && !i.phase);
  const soon = items.filter((i) => !i.agencyOnly && i.phase);
  const agency = items.filter((i) => i.agencyOnly);
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  // Barra do celular: as abas fixas que estiverem liberadas, completadas com outras liberadas.
  const preferred = TAB_BAR[me.role].map((h) => items.find((n) => n.href === h)).filter((n): n is NavItem => !!n);
  const tabs = [...preferred, ...items.filter((n) => !n.agencyOnly && !n.phase && !preferred.includes(n))].slice(0, 4);
  const tabHrefs = tabs.map((t) => t.href);
  const current = nav.find((n) => isActive(n.href));
  const lockedHere = !isAgency && isLocked(pathname);

  return (
    <div style={{ ["--brand" as string]: client.brandColor, ["--brand-accent" as string]: client.accentColor ?? client.brandColor }} className="min-h-dvh">
      {/* Barra lateral (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col border-r border-hairline lg:flex">
        <div className="px-4 pt-6 pb-6">
          <ClientSwitcher />
        </div>
        <nav className="flex-1 space-y-8 overflow-y-auto px-6 pb-6" aria-label="Principal">
          <div>
            <p className="micro mb-3">01 — The Frame</p>
            {main.map((i) => (
              <NavLink key={i.href} item={i} active={isActive(i.href)} count={countFor(i)} large locked={isAgency && isLocked(i.href)} />
            ))}
          </div>
          {soon.length > 0 && (
            <div>
              <p className="micro mb-2.5">02 — Inteligência e gestão</p>
              {soon.map((i) => (
                <NavLink key={i.href} item={i} active={isActive(i.href)} count={countFor(i)} locked={isAgency && isLocked(i.href)} />
              ))}
            </div>
          )}
          {isAgency && (
            <div>
              <p className="micro mb-2.5">03 — Agência</p>
              {agency.map((i) => (
                <NavLink key={i.href} item={i} active={isActive(i.href)} count={countFor(i)} />
              ))}
            </div>
          )}
        </nav>
        <div className="border-t border-hairline p-3">
          <UserMenu />
        </div>
      </aside>

      {/* Barra superior */}
      <header className="glass sticky top-0 z-20 border-b border-hairline pt-[env(safe-area-inset-top)] lg:ml-[252px] lg:border-transparent">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 sm:px-6 lg:px-10">
          <div className="min-w-0 flex-1 lg:hidden">
            {isAgency ? (
              <MobileClientSwitch />
            ) : (
              <Wordmark client={client} />
            )}
          </div>
          <p className="micro hidden flex-1 lg:block">
            <span className="text-label-3">{pathname === MASTER ? "The Frame" : client.name}</span>
            <span className="mx-2 text-label-3">—</span>
            <span className="text-label">{pathname === MASTER ? "Visão geral" : current?.label}</span>
          </p>
          <Bell_ />
          <div className="lg:hidden">
            <UserMenu compact />
          </div>
        </div>
      </header>

      <EntryLoader client={client} agency={isAgency} />

      <main className="lg:ml-[252px]">
        <div className="mx-auto max-w-[1280px] px-4 pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 lg:px-10 lg:pb-16">
          {lockedHere ? (
            <Empty
              icon={<Lock className="size-6" />}
              title="Esta seção ainda não foi liberada"
              text={`A agência vai liberar ${current?.label ?? "esta seção"} para ${client.name} em breve.`}
              action={
                <Link href={ALWAYS_OPEN} className="text-[14px] font-medium text-label underline underline-offset-4">
                  Voltar ao início
                </Link>
              }
            />
          ) : (
            children
          )}
        </div>
      </main>

      {/* Barra de abas (celular) */}
      <nav className="glass fixed inset-x-0 bottom-0 z-30 border-t border-hairline pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Abas">
        <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
          {tabs.map((t) => {
            const active = isActive(t.href);
            const Icon = t.icon;
            return (
              <Link key={t.href} href={t.href} className={cn("relative flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[10px] font-medium", active ? "text-label" : "text-label-3")}>
                <span className={cn("absolute top-0 h-px w-8 transition-colors", active ? "bg-label" : "bg-transparent")} />
                <Icon className="size-[22px]" strokeWidth={1.4} />
                {t.short ?? t.label}
                {countFor(t) > 0 && (
                  <span className="absolute top-1 left-[calc(50%+8px)] min-w-4 rounded-full bg-ink px-1 text-center text-[10px] leading-4 font-medium text-on-ink">{countFor(t)}</span>
                )}
              </Link>
            );
          })}
          <button onClick={() => setMore(true)} className={cn("flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[10px] font-medium", more ? "text-label" : "text-label-3")}>
            <MoreHorizontal className="size-6" strokeWidth={1.6} />
            Mais
          </button>
        </div>
      </nav>

      <Modal open={more} onClose={() => setMore(false)} title="Mais">
        {/* Menu em palavras grandes, como o menu do celular da referência. */}
        <div className="pb-4">
          {items
            .filter((i) => !tabHrefs.includes(i.href))
            .map((i) => (
              <Link
                key={i.href}
                href={i.href}
                onClick={() => setMore(false)}
                className={cn(
                  "flex items-baseline gap-3 py-1 text-[28px] leading-[1.15] font-medium tracking-[-0.035em]",
                  isActive(i.href) ? "text-label" : i.phase ? "text-label-3" : "text-label-2"
                )}
              >
                <span>
                  {i.label}
                  <span className={isActive(i.href) ? "" : "text-transparent"}>.</span>
                </span>
                {i.phase && <span className="micro !text-label-3">Em breve</span>}
              </Link>
            ))}
        </div>
      </Modal>
    </div>
  );
}

function MobileClientSwitch() {
  const { db, client, switchClient } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  if (!client) return null;
  const onMaster = pathname === MASTER;
  return (
    <label className="relative inline-flex max-w-full items-center gap-1.5">
      {onMaster ? <Logotype text="The Frame" className="block truncate text-[11px] text-label" /> : <Wordmark client={client} />}
      <ChevronsUpDown className="size-3.5 shrink-0 text-label-3" />
      <select
        aria-label="Trocar de cliente"
        className="absolute inset-0 opacity-0"
        value={onMaster ? MASTER : client.id}
        onChange={(e) => {
          if (e.target.value === MASTER) return router.push(MASTER);
          switchClient(e.target.value);
          if (onMaster) router.push("/inicio");
        }}
      >
        <option value={MASTER}>Visão geral (todos)</option>
        {db.clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function FirstClient() {
  const { switchClient, logout } = useStore();
  const router = useRouter();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
      <Logotype text="The Frame" className="block text-[13px] text-label" />
      <h1 className="mt-8 text-[32px] leading-tight font-semibold tracking-[-0.03em]">Cadastre o primeiro cliente</h1>
      <p className="mt-2 mb-8 text-[15px] text-label-2">Depois você cria os acessos dele em Acessos.</p>
      <ClientForm onDone={(id) => switchClient(id)} />
      <button
        onClick={() => {
          logout();
          router.replace("/login");
        }}
        className="mt-10 self-start text-[13px] text-label-3 hover:text-label"
      >
        Sair
      </button>
    </main>
  );
}

/** Bloqueia telas exclusivas da agência. */
export function AgencyOnly({ children }: { children: ReactNode }) {
  const { me } = useStore();
  if (me?.role !== "agency")
    return <Empty title="Área exclusiva da agência" text="Esta tela não faz parte do portal do cliente." />;
  return <>{children}</>;
}
