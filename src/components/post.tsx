"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Heart, MessageCircle, MoreHorizontal, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { FORMATS, NETWORKS } from "@/lib/meta";
import { capitalize, fmt } from "@/lib/dates";
import type { Client, Post } from "@/lib/types";
import { Media, Modal, NetworkGlyph, StatusPill } from "./kit";

export const latest = (p: Post) => p.versions[p.versions.length - 1];

export function aspectOf(p: Pick<Post, "format">) {
  return p.format === "reels" || p.format === "stories" ? "aspect-[9/16]" : "aspect-[4/5]";
}

export function PostThumb({ post, className, version, count }: { post: Post; className?: string; version?: number; count?: boolean }) {
  const v = version ? post.versions[version - 1] : latest(post);
  return (
    <div className={cn("relative overflow-hidden bg-fill", className)}>
      <Media src={v.images[0]} alt={post.title} className="size-full object-cover" />
      {count && post.format === "carrossel" && v.images.length > 1 && (
        <span className="absolute top-1.5 right-1.5 rounded-full bg-black/45 px-1.5 text-[10px] leading-4 font-medium text-white backdrop-blur">
          1/{v.images.length}
        </span>
      )}
    </div>
  );
}

export function PostMeta({ post, className }: { post: Post; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] text-label-2", className)}>
      <NetworkGlyph network={post.network} />
      {FORMATS[post.format].label}, {capitalize(fmt.weekdayDay(post.date))}, {fmt.time(post.date)}
    </span>
  );
}

export function PostRow({ post, href, right }: { post: Post; href?: string; right?: React.ReactNode }) {
  const body = (
    <>
      <PostThumb post={post} className="h-14 w-11 shrink-0 rounded-[3px]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{post.title}</p>
        <PostMeta post={post} className="mt-0.5" />
      </div>
      {right ?? <StatusPill status={post.status} className="hidden sm:inline-flex" />}
    </>
  );
  const cls = "flex items-center gap-3 px-4 py-3 transition-colors [&:not(:first-child)]:border-t border-hairline";
  return href ? (
    <Link href={href} className={cn(cls, "hover:bg-fill/60")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Simulação da aparência no feed do Instagram, no tamanho real do formato. */
export function InstagramPreview({ post, client, version, open, onClose }: { post: Post; client: Client; version?: number; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={`Prévia no ${NETWORKS[post.network]}`} size="sm">
      <FeedMock post={post} client={client} version={version} />
      <p className="mt-3 text-center text-[12px] text-label-3">
        {FORMATS[post.format].w} × {FORMATS[post.format].h} px
      </p>
    </Modal>
  );
}

export function FeedMock({ post, client, version }: { post: Post; client: Client; version?: number }) {
  const v = version ? post.versions[version - 1] : latest(post);
  const [i, setI] = useState(0);
  const tall = post.format === "reels" || post.format === "stories";
  const n = v.images.length;
  const go = (d: number) => setI((x) => Math.max(0, Math.min(n - 1, x + d)));

  const avatar = (
    <span className="grid size-8 place-items-center rounded-full p-[2px]" style={{ background: "linear-gradient(45deg,#f9ce34,#ee2a7b,#6228d7)" }}>
      <span className="grid size-full place-items-center rounded-full border-2 border-white bg-black font-serif text-[11px] text-[#e9c77b]">
        {client.logoText.slice(0, 2)}
      </span>
    </span>
  );

  if (tall) {
    return (
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[340px] overflow-hidden rounded-[10px] bg-black text-white">
        <Media src={v.images[0]} className="absolute inset-0 size-full object-cover" alt={post.title} />
        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/50 to-transparent p-3">
          {post.format === "stories" && <div className="mb-2 h-0.5 rounded bg-white/50"><div className="h-full w-1/3 rounded bg-white" /></div>}
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            {avatar}
            {client.handle}
            <span className="font-normal text-white/70">{post.format === "reels" ? "Reels" : "agora"}</span>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10">
          <p className="line-clamp-2 text-[13px] whitespace-pre-line">{v.caption}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[400px] overflow-hidden rounded-[4px] border border-hairline bg-white text-[#262626]">
      <div className="flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-semibold">
        {avatar}
        <span className="flex-1">{client.handle}</span>
        <MoreHorizontal className="size-5" />
      </div>
      <div className="relative aspect-[4/5] bg-black">
        <div className="flex h-full transition-transform duration-300 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
          {v.images.map((src, k) => (
            <Media key={k} src={src} className="size-full shrink-0 object-cover" alt={`${post.title}, imagem ${k + 1}`} />
          ))}
        </div>
        {n > 1 && (
          <>
            <span className="absolute top-3 right-3 rounded-full bg-black/60 px-2 text-[12px] leading-6 text-white">
              {i + 1}/{n}
            </span>
            {i > 0 && (
              <button aria-label="Anterior" onClick={() => go(-1)} className="absolute top-1/2 left-2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black">
                <ChevronLeft className="size-4" />
              </button>
            )}
            {i < n - 1 && (
              <button aria-label="Próxima" onClick={() => go(1)} className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black">
                <ChevronRight className="size-4" />
              </button>
            )}
          </>
        )}
      </div>
      <div className="flex items-center gap-4 px-3 pt-3">
        <Heart className="size-6" />
        <MessageCircle className="size-6" />
        <Send className="size-6" />
        {n > 1 && (
          <div className="flex flex-1 justify-center gap-1">
            {v.images.map((_, k) => (
              <span key={k} className={cn("size-1.5 rounded-full", k === i ? "bg-[#0095f6]" : "bg-[#c7c7c7]")} />
            ))}
          </div>
        )}
        <Bookmark className={cn("size-6", n <= 1 && "ml-auto")} />
      </div>
      <p className="px-3 pt-2 pb-3 text-[13px] leading-snug whitespace-pre-line">
        <span className="font-semibold">{client.handle}</span> {v.caption}
      </p>
    </div>
  );
}
