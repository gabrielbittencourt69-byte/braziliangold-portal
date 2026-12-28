export type Role = "agency" | "client";

export interface User {
  id: string;
  name: string;
  email: string;
  /** Só no modo demonstração. Com Supabase a senha fica no Supabase Auth. */
  password?: string;
  role: Role;
  /** Cliente ao qual o usuário pertence (somente role = client). */
  clientId?: string;
  title?: string;
  color: string;
}

export interface Watermark {
  enabled: boolean;
  position: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center";
  opacity: number; // 0..1
}

export interface Client {
  id: string;
  name: string;
  handle: string;
  subdomain: string;
  domain?: string;
  /** Cor principal da marca: painel de destaque, pontos e barras. */
  brandColor: string;
  /** Cor secundária da marca (ex.: o dourado da Brazilian Gold). */
  accentColor?: string;
  /** Texto do logotipo (wordmark) enquanto não há logo enviado. */
  logoText: string;
  /** Logo para fundos claros. */
  logoUrl?: string;
  /** Logo para fundos escuros (versão branca): modo escuro e marca d'água. */
  logoDarkUrl?: string;  segment: string;
  watermark: Watermark;
  /** Escopo mensal contratado (detalhado em Contratos na Fase 2). */
  scope: { feed: number; stories: number; reels: number };
  /** ImageFrame: quantas imagens (pedidos e revisões) as pessoas do cliente podem pedir por mês. */
  aiLimit?: number;
  /** ImageFrame liberado para as pessoas do cliente (a agência pode bloquear). */
  aiEnabled?: boolean;
  /** Abas do portal bloqueadas para o cliente (ex.: "/calendario"). Vazio = tudo liberado. */
  blockedTabs?: string[];
}

export type CreationSize = "1024x1024" | "1024x1536" | "1536x1024";

/** fila: aguardando o robô · gerando: o Codex está criando · pronta: imagem entregue · erro: falhou. */
export type CreationStatus = "fila" | "gerando" | "pronta" | "erro";

/** Revisões que o cliente pode pedir em cada imagem. */
export const MAX_REVISIONS = 3;
/** Limite mensal padrão do ImageFrame por cliente (igual ao padrão do banco). */
export const DEFAULT_AI_LIMIT = 30;

/** Pedidos do mês (originais e revisões; os que falharam não contam), como o banco conta. */
export function monthCount(creations: Creation[], clientId: string, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  return creations.filter((c) => c.clientId === clientId && c.status !== "erro" && c.createdAt >= start).length;
}

/** ImageFrame: um pedido de imagem (ou revisão) dentro de uma conversa (thread). */
export interface Creation {
  id: string;
  clientId: string;
  threadId: string;
  prompt: string;
  size: CreationSize;
  status: CreationStatus;
  /** Revisão de qual imagem (vazio no pedido original). */
  parentId?: string;
  /** 0 no original, 1 a 3 nas revisões. */
  revision: number;
  /** Foto enviada pelo cliente para servir de base (produto, referência). */
  baseSrc?: MediaSrc;
  /** Imagem de referência cujo estilo (luz, cores, composição) deve ser seguido. */
  styleSrc?: MediaSrc;
  /** Logo a ser aplicado na imagem gerada. */
  logoSrc?: MediaSrc;
  src?: MediaSrc;
  error?: string;
  sourceKind?: "ideia" | "pedido";
  sourceId?: string;
  createdAt: string;
  createdBy: string;
  finishedAt?: string;
}

export type Network = "instagram" | "facebook" | "tiktok";
export type Format = "imagem" | "carrossel" | "reels" | "stories";

export type PostStatus =
  | "ideia"
  | "producao"
  | "aguardando"
  | "ajuste"
  | "aprovado"
  | "agendado"
  | "publicado";

export type KanbanColumn =
  | "ideia"
  | "roteiro"
  | "design"
  | "revisao"
  | "aprovacao"
  | "agendado"
  | "publicado";

export type PartStatus = "pendente" | "aprovado" | "ajuste";
export type Part = "arte" | "legenda";

export interface Version {
  n: number;
  images: MediaSrc[];
  caption: string;
  createdAt: string;
  createdBy: string;
  note?: string;
}

export interface Pin {
  x: number; // 0..1
  y: number; // 0..1
  slide: number;
}

export interface Comment {
  id: string;
  userId: string;
  part: Part;
  text: string;
  version: number;
  pin?: Pin;
  createdAt: string;
  resolved?: boolean;
}

export type AuditAction =
  | "enviou_versao"
  | "aprovou_arte"
  | "aprovou_legenda"
  | "ajuste_arte"
  | "ajuste_legenda"
  | "comentou"
  | "moveu"
  | "reagendou";

export interface AuditEntry {
  id: string;
  userId: string;
  action: AuditAction;
  version: number;
  comment?: string;
  at: string;
  via: "portal" | "link";
}

export interface Post {
  id: string;
  clientId: string;
  title: string;
  network: Network;
  format: Format;
  /** Data e hora de publicação (ISO). */
  date: string;
  status: PostStatus;
  column: KanbanColumn;
  campaignId?: string;
  productIds: string[];
  assigneeId: string;
  /** Prazo para o cliente aprovar (ISO). */
  deadline?: string;
  versions: Version[];
  art: PartStatus;
  caption: PartStatus;
  comments: Comment[];
  audit: AuditEntry[];
  reminded?: { soon?: boolean; late?: boolean };
}

export interface Campaign {
  id: string;
  clientId: string;
  name: string;
  color: string;
}

export interface SpecialDate {
  id: string;
  /** null = data comemorativa nacional, visível para todos os clientes. */
  clientId: string | null;
  date: string; // YYYY-MM-DD
  name: string;
  /** "feriado" = feriado nacional dos EUA (calculado, não fica no banco). */
  kind: "comemorativa" | "marca" | "feriado";
}

export type MediaSrc = string | Blob;

export interface CatalogItem {
  id: string;
  clientId: string;
  kind: "foto" | "video" | "link";
  title: string;
  description: string;
  tags: { produto: string[]; colecao: string[]; campanha: string[] };
  src?: MediaSrc;
  url?: string;
  createdAt: string;
  createdBy: string;
  watermarked?: boolean;
}

export interface Product {
  id: string;
  clientId: string;
  name: string;
  sku: string;
  collection: string;
  material: string;
  price: number;
  photos: MediaSrc[];
  storeUrl: string;
}

export type FrameFormat = "feed" | "stories" | "quadrado";

export interface Frame {
  id: string;
  clientId: string;
  campaignId?: string;
  name: string;
  format: FrameFormat;
  src: MediaSrc;
}

export type NotificationType =
  | "nova_peca"
  | "prazo_proximo"
  | "prazo_vencido"
  | "ajuste"
  | "aprovado"
  | "publicado"
  | "catalogo"
  | "pedido"
  | "ideia"
  | "imageframe"
  | "tarefa";

/** Tarefas: vídeo que o cliente grava seguindo o roteiro da agência e marca quando fizer. */
export interface ClientTask {
  id: string;
  clientId: string;
  title: string;
  /** Gravar a partir de (YYYY-MM-DD). No banco, a coluna se chama "due". */
  recordFrom: string;
  /** Publicação sugerida (YYYY-MM-DD). */
  publish?: string;
  script: {
    month: string;
    occasion: string;
    /** As três partes: pergunte, mostre, finalize. */
    steps: { say: string; do: string }[];
    /** Convite do final: "Link na bio", "Envie", "Marque"... */
    cta: string;
    prep: string;
    screenText: string;
    bioLink: string;
  };
  doneAt?: string;
  doneBy?: string;
}

/** Ideias e Referências: pauta sugerida ou inspiração guardada. */
export type IdeaKind = "ideia" | "referencia";
/** nova: aguardando a agência · producao: virou card na Produção · arquivada: guardada sem uso. */
export type IdeaStatus = "nova" | "producao" | "arquivada";

export interface Idea {
  id: string;
  clientId: string;
  kind: IdeaKind;
  title: string;
  note: string;
  /** Referência: link de post, perfil ou site (inclusive concorrentes). */
  url?: string;
  /** Referência: imagem enviada (print, foto, moodboard). */
  src?: MediaSrc;
  /** Ideia: data sugerida para publicar (YYYY-MM-DD). */
  date?: string;
  status: IdeaStatus;
  /** Card criado na Produção a partir desta ideia. */
  postId?: string;
  createdAt: string;
  createdBy: string;
}

/** Situação de um pedido de arte: a agência avança, o cliente acompanha. */
export type RequestStatus = "novo" | "producao" | "entregue";

/** Pedido de arte feito pelo cliente na aba Pedido. */
export interface ArtRequest {
  id: string;
  clientId: string;
  /** Nome de quem pediu (digitado no formulário). */
  requesterName: string;
  interests: string[];
  message: string;
  confidential: boolean;
  status: RequestStatus;
  createdAt: string;
  createdBy: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  clientId: string;
  type: NotificationType;
  title: string;
  body: string;
  postId?: string;
  href: string;
  createdAt: string;
  read: boolean;
  channels: ("portal" | "email" | "whatsapp")[];
  magicToken?: string;
}

export interface MagicLink {
  token: string;
  userId: string;
  href: string;
  expiresAt: string;
}

export interface Notice {
  id: string;
  clientId: string;
  text: string;
  createdAt: string;
}

export interface Db {
  version: number;
  users: User[];
  clients: Client[];
  posts: Post[];
  campaigns: Campaign[];
  specialDates: SpecialDate[];
  catalog: CatalogItem[];
  products: Product[];
  frames: Frame[];
  notifications: AppNotification[];
  magicLinks: MagicLink[];
  notices: Notice[];
  requests: ArtRequest[];
  ideas: Idea[];
  creations: Creation[];
  tasks: ClientTask[];
}

export interface Session {
  userId: string;
  via: "senha" | "link";
  /** Cliente selecionado (agência alterna entre clientes). */
  clientId: string;
}
