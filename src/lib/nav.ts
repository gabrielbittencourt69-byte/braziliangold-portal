import {
  Aperture,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileSignature,
  FileText,
  Frame,
  House,
  Images,
  KeyRound,
  ListChecks,
  LayoutGrid,
  Lightbulb,
  Package,
  Palette,
  PlugZap,
  Send,
  Sparkles,
  SquareKanban,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  /** Nome no menu da agência, quando difere do cliente (ex.: Pedido → Pedidos). */
  agencyLabel?: string;
  short?: string;
  icon: LucideIcon;
  /** Fase em que a tela fica pronta (2 e 3 aparecem como "em breve"). */
  phase?: 2 | 3;
  agencyOnly?: boolean;
  badge?: "approvals" | "requests" | "tasks";
  /** Só aparece para clientes que têm tarefas cadastradas. */
  needsTasks?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/inicio", label: "Início", icon: House },
  { href: "/calendario", label: "Calendário", icon: CalendarDays },
  { href: "/aprovacoes", label: "Aprovações", icon: CheckCircle2, badge: "approvals" },
  { href: "/tarefas", label: "Tarefas", icon: ListChecks, badge: "tasks", needsTasks: true },
  { href: "/criativos", label: "Criativos", icon: Images },
  { href: "/catalogo", label: "Catálogo", icon: Package },
  { href: "/moldura", label: "Moldura", icon: Frame },
  { href: "/imageframe", label: "ImageFrame", icon: Aperture },
  { href: "/pedido", label: "Pedido", agencyLabel: "Pedidos", icon: Send, badge: "requests" },
  { href: "/producao", label: "Produção", icon: SquareKanban, agencyOnly: true },
  { href: "/insights", label: "Insights IA", short: "Insights", icon: Sparkles, phase: 2 },
  { href: "/relatorios", label: "Relatórios", icon: FileText, phase: 2 },
  { href: "/marca", label: "Marca", icon: Palette, phase: 2 },
  { href: "/ideias", label: "Ideias e Referências", short: "Ideias", icon: Lightbulb },
  { href: "/geral", label: "Visão geral", icon: LayoutGrid, agencyOnly: true },
  { href: "/clientes", label: "Clientes", icon: Building2, agencyOnly: true },
  { href: "/acessos", label: "Acessos", icon: KeyRound, agencyOnly: true },
  { href: "/contratos", label: "Contratos", icon: FileSignature, agencyOnly: true, phase: 2 },
  { href: "/integracoes", label: "Integrações", icon: PlugZap, agencyOnly: true, phase: 3 },
];

/** Início é a porta de entrada do cliente: fica sempre liberado. */
export const ALWAYS_OPEN = "/inicio";

/** Abas do cliente que a agência pode liberar ou bloquear. */
export function clientTabs(hasTasks: boolean) {
  return NAV.filter((i) => !i.agencyOnly && i.href !== ALWAYS_OPEN && (hasTasks || !i.needsTasks));
}

/** Aba (ou subpágina dela, ex.: /aprovacoes/p3) bloqueada para este cliente? */
export function tabBlocked(blocked: string[] | undefined, pathname: string) {
  return !!blocked?.some((h) => pathname === h || pathname.startsWith(h + "/"));
}

export const TAB_BAR = {
  client: ["/inicio", "/calendario", "/aprovacoes", "/moldura"],
  agency: ["/inicio", "/calendario", "/aprovacoes", "/producao"],
};

export { BarChart3 };
