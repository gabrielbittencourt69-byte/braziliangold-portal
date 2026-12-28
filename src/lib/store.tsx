"use client";

/* As ações leem o banco mais recente por uma ref, sempre dentro de handlers de evento.
   A regra react-hooks/refs não distingue isso de uma leitura durante a renderização. */
/* eslint-disable react-hooks/refs */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { get, set, del } from "idb-keyval";
import { toast } from "sonner";
import type { EmailOtpType, SupabaseClient } from "@supabase/supabase-js";
import { buildSeed, DB_VERSION } from "./seed";
import { can as roleCan, PermissionError, type Perm } from "./permissions";
import { HOUR, DAY } from "./dates";
import { STATUS } from "./meta";
import { jewelArt } from "./art";
import { supabase, supabaseEnabled } from "./supabase/client";
import { emptyDb, fetchAll, pushDiff } from "./supabase/sync";
import { isStorageRef, storageUrl } from "./supabase/media";
import { TABLE_KEYS, type TableKey } from "./supabase/mapping";
import type {
  AppNotification,
  ArtRequest,
  AuditAction,
  CatalogItem,
  Creation,
  Idea,
  IdeaStatus,
  Client,
  Db,
  Frame,
  KanbanColumn,
  MediaSrc,
  NotificationType,
  Part,
  Pin,
  Post,
  PostStatus,
  Product,
  RequestStatus,
  Session,
  SpecialDate,
  User,
  Watermark,
} from "./types";
import { DEFAULT_AI_LIMIT, MAX_REVISIONS, monthCount } from "./types";

/** Modo demonstração (dados de exemplo no navegador) só no `npm run dev` deste computador. */
const DEMO_ALLOWED = process.env.NODE_ENV === "development";
const DB_KEY = "portal-db";
const SESSION_KEY = "portal-session";
/** Com as variáveis do Supabase definidas, os dados vêm do banco; sem elas, modo demonstração. */
const REMOTE = supabaseEnabled;

export const uid = (p = "") => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function token() {
  const a = new Uint8Array(18);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

const COLUMN_STATUS: Record<KanbanColumn, PostStatus> = {
  ideia: "ideia",
  roteiro: "producao",
  design: "producao",
  revisao: "producao",
  aprovacao: "aguardando",
  agendado: "agendado",
  publicado: "publicado",
};

/** Status geral a partir das aprovações separadas de arte e legenda. */
function deriveStatus(p: Post): PostStatus {
  if (p.art === "ajuste" || p.caption === "ajuste") return "ajuste";
  if (p.art === "aprovado" && p.caption === "aprovado") return "aprovado";
  return "aguardando";
}

function storedSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

/** Monta a sessão do app para um usuário autenticado no Supabase. */
function sessionFor(d: Db, userId: string, via?: Session["via"]): Session | null {
  const u = d.users.find((x) => x.id === userId);
  if (!u) return null;
  const prev = storedSession();
  const same = prev?.userId === userId;
  const clientId = u.role === "client" ? u.clientId! : same && d.clients.some((c) => c.id === prev!.clientId) ? prev!.clientId : d.clients[0]?.id ?? "";
  return { userId, via: via ?? (same ? prev!.via : "senha"), clientId };
}

/** Escrita no servidor que acompanha uma alteração local. */
interface Remote {
  /** Tabelas que não devem ir pelo diff (a função do banco cuida delas). */
  skip?: TableKey[];
  rpc?: (sb: SupabaseClient) => PromiseLike<{ error: { message: string } | null }>;
}

export interface MagicLinkResult {
  ok: boolean;
  /** Só no modo demonstração: o link para abrir direto, já que não há envio de e-mail. */
  demoHref?: string;
}

interface Ctx {
  ready: boolean;
  /** "supabase" quando ligado ao banco; "local" no modo demonstração. */
  mode: "local" | "supabase";
  db: Db;
  session: Session | null;
  me: User | null;
  client: Client | null;
  can: (p: Perm) => boolean;
  /** Posts do cliente atual. */
  posts: Post[];
  login: (email: string, password: string) => Promise<boolean>;
  loginWithToken: (t: string) => string | null;
  requestMagicLink: (email: string, next?: string) => Promise<MagicLinkResult>;
  /** Conclui o login do link mágico do Supabase (página /auth/confirm). */
  confirmLink: (p: { code?: string | null; tokenHash?: string | null; type?: string | null }) => Promise<boolean>;
  logout: () => void;
  switchClient: (id: string) => void;
  saveClient: (c: Pick<Client, "name" | "handle" | "segment" | "brandColor"> & Partial<Pick<Client, "accentColor" | "logoText">> & { id?: string }) => string;
  removeClient: (id: string) => void;
  markRead: (id?: string) => void;
  decide: (postId: string, part: Part, decision: "aprovado" | "ajuste", comment?: string, pin?: Pin) => void;
  addComment: (postId: string, part: Part, text: string, pin?: Pin) => void;
  resolveComment: (postId: string, commentId: string) => void;
  newVersion: (postId: string, data: { caption: string; newArt: boolean; images?: MediaSrc[]; note?: string }) => void;
  reschedule: (postId: string, dateIso: string) => void;
  moveCard: (postId: string, column: KanbanColumn) => void;
  createPost: (data: Pick<Post, "title" | "network" | "format" | "date" | "assigneeId" | "clientId"> & { column?: KanbanColumn }) => string;
  /** Ideias e Referências: cliente e agência sugerem; o outro lado é avisado. */
  addIdea: (i: Pick<Idea, "kind" | "title" | "note" | "url" | "src" | "date">) => void;
  /** Agência: vira card na coluna Ideia da Produção; o cliente é avisado. */
  ideaToProduction: (id: string) => void;
  setIdeaStatus: (id: string, status: IdeaStatus) => void;
  removeIdea: (id: string) => void;
  /** ImageFrame: coloca um pedido (ou uma revisão, com parentId) na fila do robô da agência. */
  requestCreation: (c: Pick<Creation, "threadId" | "prompt" | "size" | "baseSrc" | "styleSrc" | "logoSrc" | "parentId" | "sourceKind" | "sourceId">) => void;
  /** Agência: libera/bloqueia o ImageFrame de um cliente e define o limite mensal. */
  setImageFrame: (clientId: string, opts: { enabled: boolean; limit: number }) => void;
  /** Agência: quais abas do portal ficam bloqueadas para o cliente. */
  setBlockedTabs: (clientId: string, tabs: string[]) => void;
  /** Tarefas: marca ou desmarca um vídeo como gravado; a agência é avisada quando o cliente marca. */
  checkTask: (id: string, done: boolean) => void;
  /** Agência: devolve para a fila um pedido que falhou ou travou. */
  retryCreation: (id: string) => void;
  /** Quem enviou apaga a própria imagem; a agência apaga qualquer uma. */
  removeCreation: (id: string) => void;
  /** Recarrega tudo do servidor (ex.: depois de gerar uma imagem no Criar). */
  refresh: () => Promise<void>;
  setDeadline: (postId: string, iso: string) => void;
  linkProducts: (postId: string, productIds: string[]) => void;
  addSpecialDate: (d: Omit<SpecialDate, "id" | "kind" | "clientId">) => void;
  removeSpecialDate: (id: string) => void;
  addCatalogItems: (items: Omit<CatalogItem, "id" | "clientId" | "createdAt" | "createdBy">[]) => void;
  removeCatalogItem: (id: string) => void;
  /** Aba Pedido: o cliente pede uma arte; a agência recebe um aviso e vê em Pedidos. */
  createRequest: (r: Pick<ArtRequest, "requesterName" | "interests" | "message" | "confidential">) => void;
  /** Agência avança a situação do pedido; o cliente é avisado. */
  setRequestStatus: (id: string, status: RequestStatus) => void;
  updateWatermark: (w: Watermark) => void;
  saveProduct: (p: Omit<Product, "clientId" | "id"> & { id?: string }) => void;
  removeProduct: (id: string) => void;
  addFrame: (f: Omit<Frame, "id" | "clientId">) => void;
  removeFrame: (id: string) => void;
  resetDemo: () => Promise<void>;
}

const StoreContext = createContext<Ctx | null>(null);

export function useStore() {
  const c = useContext(StoreContext);
  if (!c) throw new Error("useStore fora do StoreProvider");
  return c;
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dbRef = useRef<Db | null>(null);
  const roleRef = useRef<User["role"] | undefined>(undefined);
  // Fila de escritas no Supabase (em ordem) e recarga adiada enquanto há escrita pendente.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const reloadWanted = useRef(false);

  // Layout effect: roda antes dos effects das telas, que podem chamar ações logo ao montar.
  useLayoutEffect(() => {
    dbRef.current = db;
  }, [db]);

  const replaceDb = useCallback((d: Db) => {
    dbRef.current = d;
    setDb(d);
  }, []);

  /** Recarrega do Supabase. Se houver escrita na fila, espera ela terminar. */
  const reload = useCallback(async () => {
    if (!REMOTE) return;
    if (pending.current > 0) {
      reloadWanted.current = true;
      return;
    }
    try {
      const data = await fetchAll(supabase());
      if (pending.current > 0) {
        reloadWanted.current = true;
        return;
      }
      replaceDb(data);
    } catch (e) {
      toast.error("Não foi possível atualizar os dados", { description: errMsg(e) });
    }
  }, [replaceDb]);

  const signedOut = useCallback(() => {
    setSession(null);
    replaceDb(REMOTE ? emptyDb() : dbRef.current ?? emptyDb());
  }, [replaceDb]);

  // Carregamento inicial.
  useEffect(() => {
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    (async () => {
      if (REMOTE) {
        const sb = supabase();
        const { data } = sb.auth.onAuthStateChange((event) => {
          if (event === "SIGNED_OUT") signedOut();
        });
        unsubscribe = () => data.subscription.unsubscribe();
        const { data: auth } = await sb.auth.getSession();
        const userId = auth.session?.user.id;
        let loaded = emptyDb();
        let s: Session | null = null;
        if (userId) {
          try {
            loaded = await fetchAll(sb);
            s = sessionFor(loaded, userId);
          } catch (e) {
            toast.error("Não foi possível carregar os dados", { description: errMsg(e) });
          }
        }
        if (alive) {
          replaceDb(s ? loaded : emptyDb());
          setSession(s);
        }
        return;
      }
      let stored: Db | undefined;
      try {
        stored = await get<Db>(DB_KEY);
      } catch {
        stored = undefined;
      }
      const data = stored && stored.version === DB_VERSION ? stored : buildSeed();
      // No site publicado, sessão salva no navegador não vale (seria fácil de forjar).
      let s = DEMO_ALLOWED ? storedSession() : null;
      if (s && !data.users.some((u) => u.id === s!.userId)) s = null;
      if (alive) {
        replaceDb(data);
        setSession(s);
      }
    })();
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, [replaceDb, signedOut]);

  // Modo demonstração: salva no IndexedDB com pequeno atraso para agrupar alterações.
  useEffect(() => {
    if (!db || REMOTE) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      set(DB_KEY, db).catch(() => {});
    }, 250);
  }, [db]);

  // Só persiste depois do carregamento inicial, para não apagar a sessão salva.
  const loaded = !!db;
  useEffect(() => {
    if (!loaded) return;
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }, [session, loaded]);

  // Tempo real: qualquer mudança visível para este usuário recarrega os dados.
  const userId = session?.userId;
  useEffect(() => {
    if (!REMOTE || !userId) return;
    const sb = supabase();
    let t: ReturnType<typeof setTimeout> | undefined;
    const ch = sb
      .channel(`portal-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public" }, () => {
        clearTimeout(t);
        t = setTimeout(() => void reload(), 400);
      })
      .subscribe();
    // Renova as URLs assinadas dos arquivos antes de expirarem.
    const refresh = setInterval(() => void reload(), 2 * HOUR);
    return () => {
      clearTimeout(t);
      clearInterval(refresh);
      void sb.removeChannel(ch);
    };
  }, [userId, reload]);

  const me = useMemo(() => (db && session ? db.users.find((u) => u.id === session.userId) ?? null : null), [db, session]);
  useLayoutEffect(() => {
    roleRef.current = me?.role;
  }, [me]);
  const client = useMemo(() => {
    if (!db || !session || !me) return null;
    const id = me.role === "client" ? me.clientId : session.clientId;
    return db.clients.find((c) => c.id === id) ?? db.clients[0] ?? null;
  }, [db, session, me]);

  const can = useCallback((p: Perm) => roleCan(me?.role, p), [me]);

  // ---------- helpers ----------
  const guard = useCallback(
    (perm: Perm, clientId?: string) => {
      if (!me) throw new PermissionError("login");
      if (!roleCan(me.role, perm)) throw new PermissionError(perm);
      if (clientId && me.role === "client" && me.clientId !== clientId) throw new PermissionError("escopo do cliente");
    },
    [me]
  );

  const viaOf = useCallback((): "portal" | "link" => (session?.via === "link" ? "link" : "portal"), [session]);

  /**
   * Aplica uma alteração na hora (otimista) e, com Supabase, envia ao servidor em fila.
   * Se o servidor recusar, avisa e recarrega o estado verdadeiro.
   */
  const commit = useCallback(
    (fn: (d: Db) => Db, remote?: Remote) => {
      const prev = dbRef.current;
      if (!prev) return;
      const next = fn(prev);
      if (next === prev) return;
      replaceDb(next);
      if (!REMOTE) return;
      const role = roleRef.current ?? "client";
      pending.current++;
      queue.current = queue.current.then(async () => {
        const sb = supabase();
        try {
          await pushDiff(sb, prev, next, role, new Set(remote?.skip));
          if (remote?.rpc) {
            const { error } = await remote.rpc(sb);
            if (error) throw new Error(error.message);
            reloadWanted.current = true;
          }
        } catch (e) {
          toast.error("Não foi possível salvar", { description: errMsg(e) });
          reloadWanted.current = true;
        } finally {
          pending.current--;
          if (pending.current === 0 && reloadWanted.current) {
            reloadWanted.current = false;
            void reload();
          }
        }
      });
    },
    [replaceDb, reload]
  );

  /** Cria notificações para todos os usuários do lado indicado. Cliente recebe link de acesso no e-mail e no WhatsApp. */
  const notify = (
    d: Db,
    clientId: string,
    to: "client" | "agency",
    type: NotificationType,
    title: string,
    body: string,
    href: string,
    postId?: string
  ): Db => {
    const targets = d.users.filter((u) => (to === "client" ? u.role === "client" && u.clientId === clientId : u.role === "agency"));
    const notifications: AppNotification[] = [];
    const magicLinks = [...d.magicLinks];
    for (const u of targets) {
      let magicToken: string | undefined;
      // Com Supabase, o acesso rápido é o link mágico do Supabase Auth (enviado junto com o aviso).
      if (to === "client" && !REMOTE) {
        magicToken = token();
        magicLinks.push({ token: magicToken, userId: u.id, href, expiresAt: new Date(Date.now() + 72 * HOUR).toISOString() });
      }
      notifications.push({
        id: uid("n-"),
        userId: u.id,
        clientId,
        type,
        title,
        body,
        postId,
        href,
        createdAt: new Date().toISOString(),
        read: false,
        channels: to === "client" ? ["portal", "email", "whatsapp"] : ["portal", "email"],
        magicToken,
      });
    }
    return { ...d, notifications: [...notifications, ...d.notifications].slice(0, 300), magicLinks: magicLinks.slice(-500) };
  };

  const audit = (p: Post, userId: string, action: AuditAction, via: "portal" | "link", comment?: string): Post => ({
    ...p,
    audit: [
      ...p.audit,
      { id: uid("a-"), userId, action, version: p.versions.length, comment, at: new Date().toISOString(), via },
    ],
  });

  const updatePost = (d: Db, id: string, fn: (p: Post) => Post): Db => ({
    ...d,
    posts: d.posts.map((p) => (p.id === id ? fn(p) : p)),
  });

  const findPost = (id: string) => {
    const p = dbRef.current?.posts.find((x) => x.id === id);
    if (!p) throw new Error("Post não encontrado");
    return p;
  };

  // ---------- lembretes automáticos de prazo (modo demonstração; com Supabase roda no banco) ----------
  useEffect(() => {
    if (!db || REMOTE) return;
    const run = () => {
      setDb((d) => {
        if (!d) return d;
        let next = d;
        const now = Date.now();
        for (const p of d.posts) {
          if (p.status !== "aguardando" || !p.deadline) continue;
          const left = new Date(p.deadline).getTime() - now;
          if (left < 0 && !p.reminded?.late) {
            next = notify(next, p.clientId, "client", "prazo_vencido", `Prazo vencido: ${p.title}`, "Este post pode atrasar. Aprove ou peça ajuste para manter a data.", `/aprovacoes/${p.id}`, p.id);
            next = notify(next, p.clientId, "agency", "prazo_vencido", `Prazo vencido: ${p.title}`, "O cliente ainda não respondeu. O post pode atrasar.", `/aprovacoes/${p.id}`, p.id);
            next = updatePost(next, p.id, (x) => ({ ...x, reminded: { ...x.reminded, soon: true, late: true } }));
          } else if (left >= 0 && left < 24 * HOUR && !p.reminded?.soon) {
            next = notify(next, p.clientId, "client", "prazo_proximo", `Prazo próximo: ${p.title}`, "Faltam menos de 24 horas para aprovar esta peça.", `/aprovacoes/${p.id}`, p.id);
            next = updatePost(next, p.id, (x) => ({ ...x, reminded: { ...x.reminded, soon: true } }));
          }
        }
        dbRef.current = next;
        return next;
      });
    };
    run();
    const t = setInterval(run, 60_000);
    return () => clearInterval(t);
    // Executa só quando o banco fica pronto; o intervalo cuida do resto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!db]);

  // ---------- autenticação ----------
  /** Carrega os dados de quem acabou de entrar no Supabase e abre a sessão. */
  const enterRemote = useCallback(
    async (sb: SupabaseClient, userId: string, via: Session["via"]) => {
      const d = await fetchAll(sb);
      const s = sessionFor(d, userId, via);
      if (!s) {
        // Conta existe no Auth, mas a agência ainda não criou o perfil no portal.
        await sb.auth.signOut();
        toast.error("Sua conta ainda não tem acesso ao The Frame. Fale com a agência.");
        return false;
      }
      replaceDb(d);
      setSession(s);
      return true;
    },
    [replaceDb]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      if (REMOTE) {
        const sb = supabase();
        const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error || !data.user) return false;
        return enterRemote(sb, data.user.id, "senha");
      }
      // Contas de exemplo só entram no servidor de desenvolvimento, nunca no site publicado.
      if (!DEMO_ALLOWED) return false;
      const d = dbRef.current;
      const u = d?.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
      if (!u || !d) return false;
      setSession({ userId: u.id, via: "senha", clientId: u.clientId ?? d.clients[0].id });
      return true;
    },
    [enterRemote]
  );

  const loginWithToken = useCallback((t: string) => {
    if (!DEMO_ALLOWED) return null;
    const d = dbRef.current;
    const link = d?.magicLinks.find((m) => m.token === t);
    if (!d || !link || new Date(link.expiresAt).getTime() < Date.now()) return null;
    const u = d.users.find((x) => x.id === link.userId);
    if (!u) return null;
    setSession({ userId: u.id, via: "link", clientId: u.clientId ?? d.clients[0].id });
    return link.href;
  }, []);

  const requestMagicLink = useCallback(async (email: string, next = "/inicio"): Promise<MagicLinkResult> => {
    if (REMOTE) {
      const { error } = await supabase().auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}` },
      });
      return { ok: !error };
    }
    if (!DEMO_ALLOWED) return { ok: false };
    const d = dbRef.current;
    const u = d?.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || !d) return { ok: false };
    const t = token();
    replaceDb({ ...d, magicLinks: [...d.magicLinks, { token: t, userId: u.id, href: next, expiresAt: new Date(Date.now() + HOUR).toISOString() }] });
    return { ok: true, demoHref: `/m/${t}` };
  }, [replaceDb]);

  const confirmLink: Ctx["confirmLink"] = useCallback(
    async ({ code, tokenHash, type }) => {
      if (!REMOTE) return false;
      const sb = supabase();
      const res = tokenHash
        ? await sb.auth.verifyOtp({ token_hash: tokenHash, type: (type || "email") as EmailOtpType })
        : code
        ? await sb.auth.exchangeCodeForSession(code)
        : null;
      const user = res?.data.user;
      if (!res || res.error || !user) return false;
      return enterRemote(sb, user.id, "link");
    },
    [enterRemote]
  );

  const logout = useCallback(() => {
    if (REMOTE) void supabase().auth.signOut();
    signedOut();
  }, [signedOut]);

  const switchClient = useCallback(
    (id: string) => {
      guard("clients.all");
      setSession((s) => (s ? { ...s, clientId: id } : s));
    },
    [guard]
  );

  /** Cria ou edita um cliente (só agência). Devolve o id. */
  const saveClient: Ctx["saveClient"] = useCallback(
    (c) => {
      guard("clients.all");
      const id = c.id ?? uid("cl-");
      commit((d) => {
        const exists = d.clients.some((x) => x.id === id);
        const base: Client = {
          id,
          name: c.name,
          handle: c.handle,
          subdomain: c.handle,
          brandColor: c.brandColor,
          accentColor: c.accentColor,
          logoText: c.logoText || c.name,
          segment: c.segment,
          watermark: { enabled: false, position: "bottom-right", opacity: 0.5 },
          scope: { feed: 0, stories: 0, reels: 0 },
        };
        return {
          ...d,
          clients: exists ? d.clients.map((x) => (x.id === id ? { ...x, ...c, logoText: c.logoText || c.name } : x)) : [...d.clients, base],
        };
      });
      return id;
    },
    [guard, commit]
  );

  /** Apaga o cliente com tudo dele: posts, catálogo, pedidos e os acessos das pessoas do cliente. */
  const removeClient: Ctx["removeClient"] = useCallback(
    (id) => {
      guard("clients.all");
      commit(
        (d) => {
          const people = new Set(d.users.filter((u) => u.role === "client" && u.clientId === id).map((u) => u.id));
          const keep = <T extends { clientId?: string | null }>(xs: T[]) => xs.filter((x) => x.clientId !== id);
          return {
            ...d,
            clients: d.clients.filter((c) => c.id !== id),
            users: d.users.filter((u) => !people.has(u.id)),
            posts: keep(d.posts),
            campaigns: keep(d.campaigns),
            specialDates: keep(d.specialDates),
            catalog: keep(d.catalog),
            products: keep(d.products),
            frames: keep(d.frames),
            notifications: d.notifications.filter((n) => n.clientId !== id && !people.has(n.userId)),
            notices: keep(d.notices),
            requests: keep(d.requests),
            ideas: keep(d.ideas),
            creations: keep(d.creations),
          };
        },
        // No banco, uma função apaga tudo de uma vez (inclusive as contas de login).
        { skip: [...TABLE_KEYS], rpc: (sb) => sb.rpc("client_delete", { p_client: id }) }
      );
      setSession((s) => (s && s.clientId === id ? { ...s, clientId: dbRef.current?.clients[0]?.id ?? "" } : s));
    },
    [guard, commit]
  );

  // ---------- ações ----------
  const markRead = useCallback(
    (id?: string) => {
      if (!me) return;
      commit(
        (d) => ({ ...d, notifications: d.notifications.map((n) => (n.userId === me.id && (!id || n.id === id) && !n.read ? { ...n, read: true } : n)) }),
        { skip: ["notifications"], rpc: (sb) => sb.rpc("mark_read", { p_ids: id ? [id] : null }) }
      );
    },
    [me, commit]
  );

  const decide: Ctx["decide"] = useCallback(
    (postId, part, decision, comment, pin) => {
      const p = findPost(postId);
      guard("post.approve", p.clientId);
      if (decision === "ajuste" && !comment?.trim()) throw new Error("Descreva o ajuste para a equipe.");
      const user = me!;
      const via = viaOf();
      commit(
        (d) => {
          let next = updatePost(d, postId, (x) => {
            let y: Post = { ...x, [part === "arte" ? "art" : "caption"]: decision };
            if (comment?.trim()) {
              y.comments = [
                ...y.comments,
                { id: uid("c-"), userId: user.id, part, text: comment.trim(), version: y.versions.length, pin, createdAt: new Date().toISOString() },
              ];
            }
            y = audit(y, user.id, decision === "aprovado" ? (part === "arte" ? "aprovou_arte" : "aprovou_legenda") : part === "arte" ? "ajuste_arte" : "ajuste_legenda", via, comment?.trim() || undefined);
            y.status = deriveStatus(y);
            if (y.status === "ajuste") y.column = "design";
            return y;
          });
          const after = next.posts.find((x) => x.id === postId)!;
          const partLabel = part === "arte" ? "arte" : "legenda";
          if (decision === "ajuste") {
            next = notify(next, after.clientId, "agency", "ajuste", `Ajuste solicitado na ${partLabel}`, `${user.name} pediu ajuste em ${after.title}: “${comment!.trim()}”`, `/aprovacoes/${postId}`, postId);
          } else if (after.status === "aprovado") {
            next = notify(next, after.clientId, "agency", "aprovado", "Peça aprovada", `${user.name} aprovou arte e legenda de ${after.title}.`, `/aprovacoes/${postId}`, postId);
          }
          return next;
        },
        {
          skip: ["posts", "notifications"],
          rpc: (sb) => sb.rpc("decide", { p_post: postId, p_part: part, p_decision: decision, p_comment: comment ?? null, p_pin: pin ?? null, p_via: via }),
        }
      );
    },
    [guard, me, viaOf, commit]
  );

  const addComment: Ctx["addComment"] = useCallback(
    (postId, part, text, pin) => {
      const p = findPost(postId);
      guard("post.comment", p.clientId);
      const user = me!;
      const via = viaOf();
      commit(
        (d) => {
          let next = updatePost(d, postId, (x) =>
            audit(
              { ...x, comments: [...x.comments, { id: uid("c-"), userId: user.id, part, text: text.trim(), version: x.versions.length, pin, createdAt: new Date().toISOString() }] },
              user.id,
              "comentou",
              via,
              text.trim()
            )
          );
          next =
            user.role === "client"
              ? notify(next, p.clientId, "agency", "ajuste", `Novo comentário em ${p.title}`, `${user.name}: “${text.trim()}”`, `/aprovacoes/${postId}`, postId)
              : notify(next, p.clientId, "client", "ajuste", `A equipe respondeu em ${p.title}`, `${user.name}: “${text.trim()}”`, `/aprovacoes/${postId}`, postId);
          return next;
        },
        {
          skip: ["posts", "notifications"],
          rpc: (sb) => sb.rpc("add_comment", { p_post: postId, p_part: part, p_text: text, p_pin: pin ?? null, p_via: via }),
        }
      );
    },
    [guard, me, viaOf, commit]
  );

  const resolveComment: Ctx["resolveComment"] = useCallback(
    (postId, commentId) => {
      guard("post.edit", findPost(postId).clientId);
      commit((d) => updatePost(d, postId, (x) => ({ ...x, comments: x.comments.map((c) => (c.id === commentId ? { ...c, resolved: !c.resolved } : c)) })));
    },
    [guard, commit]
  );

  const newVersion: Ctx["newVersion"] = useCallback(
    (postId, { caption, newArt: generateArt, images: uploaded, note }) => {
      const newArt = generateArt || !!uploaded?.length;
      const p = findPost(postId);
      guard("post.edit", p.clientId);
      const user = me!;
      commit((d) => {
        let next = updatePost(d, postId, (x) => {
          const last = x.versions[x.versions.length - 1];
          const tall = x.format === "reels" || x.format === "stories";
          const bgs = ["noir", "creme", "verde", "vinho", "rosa", "areia"] as const;
          const pieces = ["anel", "colar", "brinco", "pulseira", "pingente", "argola"] as const;
          const images: MediaSrc[] = uploaded?.length
            ? uploaded
            : newArt
            ? last.images.map((_, i) =>
                jewelArt({ bg: bgs[(x.versions.length + i) % bgs.length], piece: pieces[(x.versions.length * 2 + i) % pieces.length], w: 1080, h: tall ? 1920 : 1350, headline: i === 0 ? x.title.split(":")[0] : undefined, align: tall ? "top" : "bottom", rot: (x.versions.length * 5) % 14 - 7 })
              )
            : last.images;
          const captionChanged = caption.trim() !== last.caption.trim();
          let y: Post = {
            ...x,
            versions: [...x.versions, { n: x.versions.length + 1, images, caption, createdAt: new Date().toISOString(), createdBy: user.id, note }],
            art: newArt ? "pendente" : x.art === "ajuste" ? "pendente" : x.art,
            caption: captionChanged ? "pendente" : x.caption === "ajuste" ? "pendente" : x.caption,
            column: "aprovacao",
            deadline: !x.deadline || new Date(x.deadline).getTime() < Date.now() + 12 * HOUR ? new Date(Date.now() + 48 * HOUR).toISOString() : x.deadline,
            reminded: {},
          };
          y = audit(y, user.id, "enviou_versao", "portal", note);
          y.status = deriveStatus(y);
          return y;
        });
        const after = next.posts.find((x) => x.id === postId)!;
        next = notify(next, after.clientId, "client", "nova_peca", "Nova versão para aprovar", `${after.title} (v${after.versions.length}) está esperando sua aprovação.`, `/aprovacoes/${postId}`, postId);
        return next;
      });
    },
    [guard, me, commit]
  );

  const reschedule: Ctx["reschedule"] = useCallback(
    (postId, iso) => {
      const p = findPost(postId);
      guard("post.reschedule", p.clientId);
      const user = me!;
      commit((d) => updatePost(d, postId, (x) => audit({ ...x, date: iso }, user.id, "reagendou", "portal", new Date(iso).toLocaleString("pt-BR"))));
    },
    [guard, me, commit]
  );

  const moveCard: Ctx["moveCard"] = useCallback(
    (postId, column) => {
      const p = findPost(postId);
      guard("kanban.move", p.clientId);
      if (p.column === column) return;
      const user = me!;
      commit((d) => {
        let next = updatePost(d, postId, (x) => {
          const y: Post = { ...x, column };
          if (column === "aprovacao") {
            // Entra na fila do cliente. Partes já aprovadas continuam aprovadas.
            y.art = x.art === "aprovado" ? "aprovado" : "pendente";
            y.caption = x.caption === "aprovado" ? "aprovado" : "pendente";
            y.status = deriveStatus(y);
            if (!x.deadline || new Date(x.deadline).getTime() < Date.now()) y.deadline = new Date(Date.now() + 48 * HOUR).toISOString();
            y.reminded = {};
          } else {
            y.status = COLUMN_STATUS[column];
            if (column === "agendado" || column === "publicado") {
              y.art = "aprovado";
              y.caption = "aprovado";
            }
          }
          return audit(y, user.id, "moveu", "portal", STATUS[y.status].label);
        });
        const after = next.posts.find((x) => x.id === postId)!;
        if (column === "aprovacao" && after.status === "aguardando") {
          next = notify(next, after.clientId, "client", "nova_peca", "Nova peça para aprovar", `${after.title} está esperando sua aprovação.`, `/aprovacoes/${postId}`, postId);
        }
        if (column === "publicado") {
          next = notify(next, after.clientId, "client", "publicado", "Post publicado", `${after.title} foi publicado.`, `/criativos?post=${postId}`, postId);
        }
        return next;
      });
    },
    [guard, me, commit]
  );

  const createPost: Ctx["createPost"] = useCallback(
    (data) => {
      guard("post.create", data.clientId);
      const user = me!;
      const tall = data.format === "reels" || data.format === "stories";
      const column = data.column ?? "ideia";
      const post: Post = {
        id: uid("p-"),
        clientId: data.clientId,
        title: data.title,
        network: data.network,
        format: data.format,
        date: data.date,
        status: COLUMN_STATUS[column],
        column,
        productIds: [],
        assigneeId: data.assigneeId,
        versions: [
          {
            n: 1,
            images: (data.format === "carrossel" ? [0, 1, 2] : [0]).map((i) =>
              jewelArt({ bg: (["creme", "noir", "areia"] as const)[i], piece: (["anel", "colar", "argola"] as const)[i], w: 1080, h: tall ? 1920 : 1350, headline: i === 0 ? data.title : undefined, align: tall ? "top" : "bottom" })
            ),
            caption: "",
            createdAt: new Date().toISOString(),
            createdBy: user.id,
          },
        ],
        art: "pendente",
        caption: "pendente",
        comments: [],
        audit: [],
      };
      commit((d) => ({ ...d, posts: [...d.posts, post] }));
      return post.id;
    },
    [guard, me, commit]
  );

  const addIdea: Ctx["addIdea"] = useCallback(
    (i) => {
      if (!client || !me) return;
      guard("ideas.create", client.id);
      const idea: Idea = { ...i, id: uid("id-"), clientId: client.id, status: "nova", createdAt: new Date().toISOString(), createdBy: me.id };
      const what = idea.kind === "ideia" ? "Nova ideia" : "Nova referência";
      const title = me.role === "client" ? `${what} de ${me.name}` : `${what} da agência`;
      const body = [idea.title, idea.note].filter(Boolean).join(": ").slice(0, 300);
      const to = me.role === "client" ? "agency" : "client";
      commit(
        (d) => notify({ ...d, ideas: [idea, ...d.ideas] }, client.id, to, "ideia", title, body, "/ideias"),
        // O cliente não grava notificações direto: o banco avisa a agência.
        me.role === "client"
          ? { rpc: (sb) => sb.rpc("notify_side", { p_client: client.id, p_to: "agency", p_type: "ideia", p_title: title, p_body: body, p_href: "/ideias" }) }
          : undefined
      );
    },
    [guard, client, me, commit]
  );

  const ideaToProduction: Ctx["ideaToProduction"] = useCallback(
    (id) => {
      const idea = dbRef.current?.ideas.find((x) => x.id === id);
      if (!idea || idea.postId) return;
      guard("ideas.manage", idea.clientId);
      const when = idea.date ? new Date(`${idea.date}T10:00:00`) : new Date(Date.now() + 7 * 24 * HOUR);
      if (when.getTime() < Date.now()) when.setTime(Date.now() + 7 * 24 * HOUR);
      const postId = createPost({ clientId: idea.clientId, title: idea.title, network: "instagram", format: "imagem", date: when.toISOString(), assigneeId: me?.id ?? "", column: "ideia" });
      commit((d) =>
        notify(
          { ...d, ideas: d.ideas.map((x) => (x.id === id ? { ...x, status: "producao", postId } : x)) },
          idea.clientId,
          "client",
          "ideia",
          "Sua ideia entrou em produção",
          idea.title,
          "/ideias"
        )
      );
    },
    [guard, me, createPost, commit]
  );

  const setIdeaStatus: Ctx["setIdeaStatus"] = useCallback(
    (id, status) => {
      const idea = dbRef.current?.ideas.find((x) => x.id === id);
      if (!idea || idea.status === status) return;
      guard("ideas.manage", idea.clientId);
      commit((d) => ({ ...d, ideas: d.ideas.map((x) => (x.id === id ? { ...x, status } : x)) }));
    },
    [guard, commit]
  );

  const requestCreation: Ctx["requestCreation"] = useCallback(
    (c) => {
      if (!client || !me) return;
      guard("ideas.create", client.id);
      const parent = c.parentId ? dbRef.current?.creations.find((x) => x.id === c.parentId) : undefined;
      if (c.parentId && (!parent || parent.status !== "pronta")) throw new Error("A imagem ainda não ficou pronta.");
      const revision = parent ? parent.revision + 1 : 0;
      if (revision > MAX_REVISIONS && !roleCan(me.role, "ideas.manage")) throw new Error(`Esta imagem já usou as ${MAX_REVISIONS} revisões.`);
      if (!roleCan(me.role, "ideas.manage")) {
        if (client.aiEnabled === false) throw new Error("O ImageFrame está desativado para a sua empresa. Fale com a agência.");
        const limit = client.aiLimit ?? DEFAULT_AI_LIMIT;
        if (monthCount(dbRef.current?.creations ?? [], client.id) >= limit) throw new Error(`Limite de ${limit} imagens por mês atingido. Fale com a agência.`);
      }
      if (parent && dbRef.current?.creations.some((x) => x.parentId === parent.id)) throw new Error("Esta imagem já tem uma revisão pedida.");
      const item: Creation = {
        ...c,
        threadId: parent?.threadId ?? c.threadId,
        size: parent?.size ?? c.size,
        status: "fila",
        revision,
        id: uid("cr-"),
        clientId: client.id,
        createdAt: new Date().toISOString(),
        createdBy: me.id,
      };
      commit((d) => ({ ...d, creations: [...d.creations, item] }));
    },
    [guard, client, me, commit]
  );

  const setImageFrame: Ctx["setImageFrame"] = useCallback(
    (clientId, { enabled, limit }) => {
      guard("clients.all");
      const l = Math.max(0, Math.min(10000, Math.round(limit)));
      commit((d) => ({ ...d, clients: d.clients.map((x) => (x.id === clientId ? { ...x, aiEnabled: enabled, aiLimit: l } : x)) }));
    },
    [guard, commit]
  );

  const setBlockedTabs: Ctx["setBlockedTabs"] = useCallback(
    (clientId, tabs) => {
      guard("clients.all");
      const clean = [...new Set(tabs.filter((t) => /^\/[a-z]+$/.test(t)))].sort();
      commit((d) => ({ ...d, clients: d.clients.map((x) => (x.id === clientId ? { ...x, blockedTabs: clean } : x)) }));
    },
    [guard, commit]
  );

  const checkTask: Ctx["checkTask"] = useCallback(
    (id, done) => {
      const t = dbRef.current?.tasks.find((x) => x.id === id);
      if (!t || !me || done === !!t.doneAt) return;
      guard("tasks.check", t.clientId);
      commit(
        (d) => {
          const next = {
            ...d,
            tasks: d.tasks.map((x) => (x.id === id ? { ...x, doneAt: done ? new Date().toISOString() : undefined, doneBy: done ? me.id : undefined } : x)),
          };
          if (!done || me.role === "agency") return next;
          return notify(next, t.clientId, "agency", "tarefa", "Vídeo gravado", `${me.name} marcou como feito: ${t.title}.`, "/tarefas");
        },
        { skip: ["tasks", "notifications"], rpc: (sb) => sb.rpc("task_check", { p_id: id, p_done: done }) }
      );
    },
    [guard, me, commit]
  );

  const retryCreation: Ctx["retryCreation"] = useCallback(
    (id) => {
      const c = dbRef.current?.creations.find((x) => x.id === id);
      if (!c) return;
      guard("ideas.manage", c.clientId);
      commit((d) => ({ ...d, creations: d.creations.map((x) => (x.id === id ? { ...x, status: "fila", error: undefined } : x)) }));
    },
    [guard, commit]
  );

  const removeCreation: Ctx["removeCreation"] = useCallback(
    (id) => {
      const c = dbRef.current?.creations.find((x) => x.id === id);
      if (!c || !me) return;
      if (!(c.createdBy === me.id || roleCan(me.role, "ideas.manage"))) throw new PermissionError("creations.delete");
      guard("ideas.create", c.clientId);
      commit((d) => ({ ...d, creations: d.creations.filter((x) => x.id !== id) }));
    },
    [guard, me, commit]
  );

  const removeIdea: Ctx["removeIdea"] = useCallback(
    (id) => {
      const idea = dbRef.current?.ideas.find((x) => x.id === id);
      if (!idea || !me) return;
      if (!(idea.createdBy === me.id || roleCan(me.role, "ideas.manage"))) throw new PermissionError("ideas.delete");
      guard("ideas.create", idea.clientId);
      commit((d) => ({ ...d, ideas: d.ideas.filter((x) => x.id !== id) }));
    },
    [guard, me, commit]
  );

  const setDeadline: Ctx["setDeadline"] = useCallback(
    (postId, iso) => {
      guard("post.edit", findPost(postId).clientId);
      commit((d) => updatePost(d, postId, (x) => ({ ...x, deadline: iso, reminded: {} })));
    },
    [guard, commit]
  );

  const linkProducts: Ctx["linkProducts"] = useCallback(
    (postId, ids) => {
      guard("post.edit", findPost(postId).clientId);
      commit((d) => updatePost(d, postId, (x) => ({ ...x, productIds: ids })));
    },
    [guard, commit]
  );

  const addSpecialDate: Ctx["addSpecialDate"] = useCallback(
    (sd) => {
      if (!client) return;
      guard("dates.add", client.id);
      commit((d) => ({ ...d, specialDates: [...d.specialDates, { ...sd, id: uid("sd-"), clientId: client.id, kind: "marca" }] }));
    },
    [guard, client, commit]
  );

  const removeSpecialDate: Ctx["removeSpecialDate"] = useCallback(
    (id) => {
      guard("dates.add", client?.id);
      commit((d) => ({ ...d, specialDates: d.specialDates.filter((s) => !(s.id === id && s.clientId === client?.id)) }));
    },
    [guard, client, commit]
  );

  const addCatalogItems: Ctx["addCatalogItems"] = useCallback(
    (items) => {
      if (!client || !me) return;
      guard("catalog.upload", client.id);
      const created = items.map((it) => ({ ...it, id: uid("ct-"), clientId: client.id, createdAt: new Date().toISOString(), createdBy: me.id }));
      const label = created.length === 1 ? created[0].title : `${created.length} materiais`;
      const title = "Material novo no catálogo";
      const body = me.role === "client" ? `${label} enviado por ${me.name}.` : `A agência adicionou ${label}.`;
      commit(
        (d) => notify({ ...d, catalog: [...created, ...d.catalog] }, client.id, me.role === "client" ? "agency" : "client", "catalogo", title, body, "/catalogo"),
        // O cliente não grava notificações direto: o banco avisa a agência.
        me.role === "client"
          ? { rpc: (sb) => sb.rpc("notify_side", { p_client: client.id, p_to: "agency", p_type: "catalogo", p_title: title, p_body: body, p_href: "/catalogo" }) }
          : undefined
      );
    },
    [guard, client, me, commit]
  );

  const createRequest: Ctx["createRequest"] = useCallback(
    (r) => {
      if (!client || !me) return;
      guard("requests.create", client.id);
      const req: ArtRequest = {
        ...r,
        id: uid("rq-"),
        clientId: client.id,
        status: "novo",
        createdAt: new Date().toISOString(),
        createdBy: me.id,
      };
      const title = `Novo pedido de ${req.requesterName}${req.confidential ? " (sigiloso)" : ""}`;
      const body = [req.interests.join(", "), req.message].filter(Boolean).join(" · ");
      commit(
        (d) => notify({ ...d, requests: [req, ...d.requests] }, client.id, "agency", "pedido", title, body, "/pedido"),
        // O cliente não grava notificações direto: o banco avisa a agência.
        me.role === "client"
          ? { rpc: (sb) => sb.rpc("notify_side", { p_client: client.id, p_to: "agency", p_type: "pedido", p_title: title, p_body: body, p_href: "/pedido" }) }
          : undefined
      );
    },
    [guard, client, me, commit]
  );

  const setRequestStatus: Ctx["setRequestStatus"] = useCallback(
    (id, status) => {
      const req = dbRef.current?.requests.find((q) => q.id === id);
      if (!req || req.status === status) return;
      guard("requests.manage", req.clientId);
      const label = status === "producao" ? "entrou em produção" : status === "entregue" ? "foi entregue" : "voltou para a fila";
      const summary = req.interests.join(", ") || "Seu pedido";
      commit((d) =>
        notify(
          { ...d, requests: d.requests.map((q) => (q.id === id ? { ...q, status } : q)) },
          req.clientId,
          "client",
          "pedido",
          `Pedido ${label}`,
          `${summary}: ${req.message.slice(0, 120)}`,
          "/pedido"
        )
      );
    },
    [guard, commit]
  );

  const removeCatalogItem: Ctx["removeCatalogItem"] = useCallback(
    (id) => {
      const item = dbRef.current?.catalog.find((c) => c.id === id);
      if (!item || !me) return;
      if (!(item.createdBy === me.id || roleCan(me.role, "catalog.delete.any"))) throw new PermissionError("catalog.delete");
      guard("catalog.upload", item.clientId);
      commit((d) => ({ ...d, catalog: d.catalog.filter((c) => c.id !== id) }));
    },
    [guard, me, commit]
  );

  const updateWatermark: Ctx["updateWatermark"] = useCallback(
    (w) => {
      if (!client) return;
      guard("watermark.config", client.id);
      commit((d) => ({ ...d, clients: d.clients.map((c) => (c.id === client.id ? { ...c, watermark: w } : c)) }), {
        skip: ["clients"],
        rpc: (sb) => sb.rpc("set_watermark", { p_client: client.id, p_wm: w }),
      });
    },
    [guard, client, commit]
  );

  const saveProduct: Ctx["saveProduct"] = useCallback(
    (p) => {
      if (!client) return;
      guard("products.manage", client.id);
      commit((d) => {
        if (p.id && d.products.some((x) => x.id === p.id)) {
          return { ...d, products: d.products.map((x) => (x.id === p.id ? { ...x, ...p, id: x.id, clientId: x.clientId } : x)) };
        }
        return { ...d, products: [...d.products, { ...p, id: uid("pr-"), clientId: client.id }] };
      });
    },
    [guard, client, commit]
  );

  const removeProduct: Ctx["removeProduct"] = useCallback(
    (id) => {
      guard("products.manage", client?.id);
      commit((d) => ({
        ...d,
        products: d.products.filter((x) => x.id !== id),
        posts: d.posts.map((p) => (p.productIds.includes(id) ? { ...p, productIds: p.productIds.filter((x) => x !== id) } : p)),
      }));
    },
    [guard, client, commit]
  );

  const addFrame: Ctx["addFrame"] = useCallback(
    (f) => {
      if (!client) return;
      guard("frames.manage", client.id);
      commit((d) => ({ ...d, frames: [...d.frames, { ...f, id: uid("fr-"), clientId: client.id }] }));
    },
    [guard, client, commit]
  );

  const removeFrame: Ctx["removeFrame"] = useCallback(
    (id) => {
      guard("frames.manage", client?.id);
      commit((d) => ({ ...d, frames: d.frames.filter((f) => f.id !== id) }));
    },
    [guard, client, commit]
  );

  const resetDemo = useCallback(async () => {
    if (REMOTE) return;
    await del(DB_KEY);
    replaceDb(buildSeed());
  }, [replaceDb]);

  const posts = useMemo(() => (db && client ? db.posts.filter((p) => p.clientId === client.id) : []), [db, client]);

  const value: Ctx | null = db
    ? {
        ready: true,
        mode: REMOTE ? "supabase" : "local",
        db,
        session,
        me,
        client,
        can,
        posts,
        login,
        loginWithToken,
        requestMagicLink,
        confirmLink,
        logout,
        switchClient,
        saveClient,
        removeClient,
        markRead,
        decide,
        addComment,
        resolveComment,
        newVersion,
        reschedule,
        moveCard,
        createPost,
        addIdea,
        ideaToProduction,
        setIdeaStatus,
        removeIdea,
        requestCreation,
        setImageFrame,
        setBlockedTabs,
        checkTask,
        retryCreation,
        removeCreation,
        refresh: reload,
        setDeadline,
        linkProducts,
        addSpecialDate,
        removeSpecialDate,
        addCatalogItems,
        removeCatalogItem,
        createRequest,
        setRequestStatus,
        updateWatermark,
        saveProduct,
        removeProduct,
        addFrame,
        removeFrame,
        resetDemo,
      }
    : null;

  if (!value) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="size-6 animate-spin rounded-full border-2 border-label-3 border-t-transparent" aria-label="Carregando" />
      </div>
    );
  }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** Re-renderiza periodicamente para contagens regressivas. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

// Uma URL por Blob, reaproveitada entre componentes. Os Blobs vivem no banco local
// durante toda a sessão, então as URLs não precisam ser revogadas.
const blobUrls = new WeakMap<Blob, string>();

export function mediaUrl(src?: string | Blob) {
  if (!src) return undefined;
  if (typeof src === "string") return isStorageRef(src) ? storageUrl(src) : src;
  let u = blobUrls.get(src);
  if (!u) {
    u = URL.createObjectURL(src);
    blobUrls.set(src, u);
  }
  return u;
}

/** Converte string ou Blob em URL utilizável em <img>/<video>. */
export function useMediaUrl(src?: string | Blob) {
  return mediaUrl(src);
}

export { DAY, HOUR };
