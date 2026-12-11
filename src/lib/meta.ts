import type { Format, FrameFormat, KanbanColumn, Network, PostStatus } from "./types";

export const STATUS: Record<PostStatus, { label: string; color: string }> = {
  ideia: { label: "Ideia", color: "var(--st-ideia)" },
  producao: { label: "Em produção", color: "var(--st-producao)" },
  aguardando: { label: "Aguardando aprovação", color: "var(--st-aguardando)" },
  ajuste: { label: "Ajuste solicitado", color: "var(--st-ajuste)" },
  aprovado: { label: "Aprovado", color: "var(--st-aprovado)" },
  agendado: { label: "Agendado", color: "var(--st-agendado)" },
  publicado: { label: "Publicado", color: "var(--st-publicado)" },
};

export const STATUS_ORDER: PostStatus[] = [
  "ideia",
  "producao",
  "aguardando",
  "ajuste",
  "aprovado",
  "agendado",
  "publicado",
];

export const COLUMNS: { id: KanbanColumn; label: string }[] = [
  { id: "ideia", label: "Ideia" },
  { id: "roteiro", label: "Roteiro" },
  { id: "design", label: "Design" },
  { id: "revisao", label: "Revisão interna" },
  { id: "aprovacao", label: "Aprovação do cliente" },
  { id: "agendado", label: "Agendado" },
  { id: "publicado", label: "Publicado" },
];

export const NETWORKS: Record<Network, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
};

export const FORMATS: Record<Format, { label: string; w: number; h: number }> = {
  imagem: { label: "Imagem", w: 1080, h: 1350 },
  carrossel: { label: "Carrossel", w: 1080, h: 1350 },
  reels: { label: "Reels", w: 1080, h: 1920 },
  stories: { label: "Stories", w: 1080, h: 1920 },
};

export const FRAME_FORMATS: Record<FrameFormat, { label: string; hint: string; w: number; h: number }> = {
  feed: { label: "Feed retrato", hint: "1080 × 1350", w: 1080, h: 1350 },
  stories: { label: "Stories", hint: "1080 × 1920", w: 1080, h: 1920 },
  quadrado: { label: "Quadrado", hint: "1080 × 1080", w: 1080, h: 1080 },
};
