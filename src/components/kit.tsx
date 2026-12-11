"use client";

import { forwardRef, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS } from "@/lib/meta";
import { countdown } from "@/lib/dates";
import { useMediaUrl, useNow } from "@/lib/store";
import type { MediaSrc, Network, PartStatus, PostStatus, User } from "@/lib/types";

/* ---------- Botões ---------- */

type BtnVariant = "primary" | "accent" | "secondary" | "plain" | "danger" | "success";
type BtnSize = "sm" | "md" | "lg";

const BTN_VARIANT: Record<BtnVariant, string> = {
  primary: "bg-ink text-on-ink hover:opacity-85",
  accent: "bg-ink text-on-ink hover:opacity-85",
  secondary: "text-label ring-1 ring-hairline ring-inset hover:ring-label-2",
  plain: "text-label-2 hover:text-label",
  danger: "bg-danger text-white hover:brightness-110",
  success: "bg-ok text-white hover:brightness-110",
};
// Controles em pílula, como os seletores das telas de referência.
const BTN_SIZE: Record<BtnSize, string> = {
  sm: "h-8 px-3.5 text-[13px] rounded-full gap-1.5",
  md: "h-10 px-5 text-[14px] rounded-full gap-2",
  lg: "h-12 px-6 text-[15px] rounded-full gap-2",
};

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize }
>(function Button({ variant = "secondary", size = "md", className, ...props }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-[filter,background-color,transform] duration-150 select-none active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100 [&_svg]:size-[1.1em]",
        BTN_VARIANT[variant],
        BTN_SIZE[size],
        className
      )}
      {...props}
    />
  );
});

export function IconButton({ className, label, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn("relative inline-grid size-9 shrink-0 place-items-center rounded-full text-label-2 transition-colors hover:bg-fill hover:text-label [&_svg]:size-[19px]", className)}
      {...props}
    />
  );
}

/* ---------- Status ---------- */

export function StatusPill({ status, className }: { status: PostStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium whitespace-nowrap ring-1 ring-inset", className)}
      style={{ color: s.color, ["--tw-ring-color" as string]: `color-mix(in oklab, ${s.color} 35%, transparent)` }}
    >
      <span className="size-1.5 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

export function StatusDot({ status, className }: { status: PostStatus; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", className)} style={{ background: STATUS[status].color }} title={STATUS[status].label} />;
}

const PART: Record<PartStatus, { label: string; color: string }> = {
  pendente: { label: "Pendente", color: "var(--st-aguardando)" },
  aprovado: { label: "Aprovada", color: "var(--st-aprovado)" },
  ajuste: { label: "Ajuste pedido", color: "var(--st-ajuste)" },
};

export function PartBadge({ status, label }: { status: PartStatus; label: string }) {
  const p = PART[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-label-2">
      <span className="size-2 rounded-full" style={{ background: p.color }} />
      {label}: <span style={{ color: p.color }} className="font-medium">{status === "aprovado" && label === "Legenda" ? "Aprovada" : p.label}</span>
    </span>
  );
}

export function Countdown({ iso, className }: { iso: string; className?: string }) {
  const now = useNow(30_000);
  const c = countdown(iso, now);
  return (
    <span
      className={cn("tabular-nums", c.overdue ? "text-danger" : c.soon ? "text-warn" : "text-label-2", className)}
    >
      {c.text}
    </span>
  );
}

/* ---------- Segmented control ---------- */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    // Abas como texto: ativa em destaque, demais em cinza, com um fio fino embaixo da ativa.
    <div role="tablist" className={cn("inline-flex gap-4", size === "sm" && "gap-3", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative font-medium whitespace-nowrap transition-colors",
              size === "sm" ? "py-1 text-[12px]" : "py-1.5 text-[14px]",
              active ? "text-label" : "text-label-3 hover:text-label-2"
            )}
          >
            <span className="relative">{o.label}</span>
            {active && (
              <motion.span
                layoutId={`seg-${options.map((x) => x.value).join("")}`}
                className="absolute inset-x-0 -bottom-px h-px bg-label"
                transition={{ type: "spring", bounce: 0.1, duration: 0.35 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Modal / folha ---------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  bare,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  bare?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;
  const width = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl", xl: "sm:max-w-6xl" }[size];
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className={cn(
              "relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[12px] bg-elevated shadow-[var(--shadow-sheet)] sm:rounded-[6px] sm:ring-1 sm:ring-hairline",
              width
            )}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", bounce: 0.12, duration: 0.42 }}
          >
            {!bare && (
              <div className="flex items-center gap-3 px-5 pt-4 pb-2 sm:px-6 sm:pt-5">
                <div className="mx-auto h-1 w-9 rounded-full bg-fill-2 sm:hidden absolute left-1/2 top-2 -translate-x-1/2" />
                <h2 className="title-md min-w-0 flex-1 truncate">{title}</h2>
                <IconButton label="Fechar" onClick={onClose} className="-mr-2 bg-fill">
                  <X />
                </IconButton>
              </div>
            )}
            <div className={cn("min-h-0 flex-1 overflow-y-auto", !bare && "px-5 pb-5 sm:px-6 sm:pb-6")}>{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-hairline px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* ---------- Formulários ---------- */

export const inputCls =
  "w-full rounded-[4px] bg-transparent px-3.5 py-2.5 text-[15px] text-label ring-1 ring-hairline ring-inset placeholder:text-label-3 outline-none transition-shadow focus:ring-2 focus:ring-ink/40";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="micro mb-2 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-label-3">{hint}</span>}
    </label>
  );
}

/* ---------- Layout ---------- */

/** Título em dois tons: a primeira linha escura e a continuação em cinza. */
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end gap-x-4 gap-y-4 sm:mb-12">
      <div className="min-w-0 flex-1">
        <h1 className="title-xl">
          {title}
          {subtitle && <span className="mt-3 block max-w-[46ch] text-[clamp(16px,1.6vw,19px)] leading-snug font-normal tracking-[-0.015em] text-label-2">{subtitle}</span>}
        </h1>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Group({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="dot-label">{title}</h2>}
          {action}
        </div>
      )}
      {/* Lista editorial: só fios finos, sem caixa. */}
      <div className="overflow-hidden border-y border-hairline">{children}</div>
    </section>
  );
}

/** Etiqueta pequena e retangular (variação, contagem, destaque). */
export function Chip({ children, tone = "gray", className }: { children: ReactNode; tone?: "gray" | "lime" | "danger" | "glass"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] leading-4 font-medium tracking-[0.08em] uppercase whitespace-nowrap tabular-nums",
        tone === "gray" && "text-label-2 ring-1 ring-hairline ring-inset",
        tone === "lime" && "bg-ink text-on-ink",
        tone === "danger" && "text-danger ring-1 ring-danger/40 ring-inset",
        tone === "glass" && "bg-white text-black",
        className
      )}
    >
      {children}
    </span>
  );
}

/** Número de destaque em peso leve, com unidade pequena ao lado. */
export function BigNumber({ value, unit, className }: { value: ReactNode; unit?: ReactNode; className?: string }) {
  return (
    <span className={cn("num-xl inline-flex items-baseline gap-1 text-[44px]", className)}>
      {value}
      {unit && <span className="text-[0.3em] font-normal tracking-normal text-label-2">{unit}</span>}
    </span>
  );
}

/** Bloco de métrica: rótulo, etiqueta opcional e número grande. */
export function MetricTile({ label, value, unit, chip, href, className }: { label: ReactNode; value: ReactNode; unit?: ReactNode; chip?: ReactNode; href?: string; className?: string }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="micro">{label}</span>
        {chip}
      </div>
      <BigNumber value={value} unit={unit} className="mt-8 text-[48px]" />
    </>
  );
  // Dado editorial: fio fino no topo, rótulo minúsculo e número grande, sem caixa.
  const cls = cn("group flex flex-col justify-between border-t border-hairline pt-3 transition-colors", href && "hover:border-label", className);
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-3 text-label-3 [&_svg]:size-9">{icon}</div>}
      <p className="text-[17px] font-semibold tracking-tight">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[15px] text-label-2">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Avatar({ user, size = 28, className }: { user?: Pick<User, "name" | "color"> | null; size?: number; className?: string }) {
  const initials = (user?.name ?? "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-semibold text-white", className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: user?.color ?? "#8e8e93" }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

/* ---------- Mídia ---------- */

export function Media({ src, alt = "", className, video, controls }: { src?: MediaSrc; alt?: string; className?: string; video?: boolean; controls?: boolean }) {
  const url = useMediaUrl(src);
  const isVideo = video ?? (src instanceof Blob && src.type.startsWith("video/"));
  if (!url) return <div className={cn("bg-fill", className)} />;
  if (isVideo) return <video src={url} className={className} controls={controls} muted playsInline preload="metadata" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} draggable={false} loading="lazy" decoding="async" />;
}

export function NetworkGlyph({ network, className }: { network: Network; className?: string }) {
  const c = cn("size-3.5 shrink-0", className);
  if (network === "instagram")
    return (
      <svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="2" aria-label="Instagram">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  if (network === "facebook")
    return (
      <svg viewBox="0 0 24 24" className={c} fill="currentColor" aria-label="Facebook">
        <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H7.9v3h2.6V21h3z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" className={c} fill="currentColor" aria-label="TikTok">
      <path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.6V9a7.4 7.4 0 0 0 4.3 1.4V7.3a4.3 4.3 0 0 1-3.2-1.5z" />
    </svg>
  );
}
