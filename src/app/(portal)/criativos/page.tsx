"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Images, Play } from "lucide-react";
import { useStore } from "@/lib/store";
import { FORMATS, NETWORKS, STATUS, STATUS_ORDER } from "@/lib/meta";
import { fmt } from "@/lib/dates";
import { Button, Empty, NetworkGlyph, PageHeader, StatusDot } from "@/components/kit";
import { FilterSelect } from "@/components/filter-select";
import { InstagramPreview, PostThumb } from "@/components/post";
import type { Format, Network, Post, PostStatus } from "@/lib/types";

export default function CriativosPage() {
  const { posts, db, client } = useStore();
  const [status, setStatus] = useState<PostStatus | "">("");
  const [format, setFormat] = useState<Format | "">("");
  const [network, setNetwork] = useState<Network | "">("");
  const [campaign, setCampaign] = useState<string>("");
  const [product, setProduct] = useState<string>("");
  // Abre direto a peça indicada no link (?post=id), vindo de notificações.
  const [open, setOpen] = useState<Post | null>(() => {
    const id = new URLSearchParams(window.location.search).get("post");
    return id ? posts.find((p) => p.id === id) ?? null : null;
  });

  const campaigns = db.campaigns.filter((c) => c.clientId === client?.id);
  const products = db.products.filter((p) => p.clientId === client?.id);

  const list = useMemo(
    () =>
      posts
        .filter(
          (p) =>
            (!status || p.status === status) &&
            (!format || p.format === format) &&
            (!network || p.network === network) &&
            (!campaign || p.campaignId === campaign) &&
            (!product || p.productIds.includes(product))
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [posts, status, format, network, campaign, product]
  );
  const filtered = status || format || network || campaign || product;

  return (
    <>
      <PageHeader title="Criativos" subtitle={`${list.length} ${list.length === 1 ? "peça" : "peças"}. Toque para ver como fica no feed.`} />

      <div className="scrollbar-none -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUS_ORDER.map((s) => ({ value: s, label: STATUS[s].label }))} />
        <FilterSelect label="Formato" value={format} onChange={setFormat} options={(Object.keys(FORMATS) as Format[]).map((f) => ({ value: f, label: FORMATS[f].label }))} />
        <FilterSelect label="Rede" value={network} onChange={setNetwork} options={(Object.keys(NETWORKS) as Network[]).map((n) => ({ value: n, label: NETWORKS[n] }))} />
        <FilterSelect label="Campanha" value={campaign} onChange={setCampaign} options={campaigns.map((c) => ({ value: c.id, label: c.name }))} />
        <FilterSelect label="Produto" value={product} onChange={setProduct} options={products.map((p) => ({ value: p.id, label: p.name }))} />
        {filtered && (
          <Button
            size="sm"
            variant="plain"
            onClick={() => {
              setStatus("");
              setFormat("");
              setNetwork("");
              setCampaign("");
              setProduct("");
            }}
          >
            Limpar filtros
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="tile">
          <Empty icon={<Images />} title="Nenhuma peça com estes filtros" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((p) => (
            <motion.button
              layout
              key={p.id}
              onClick={() => setOpen(p)}
              className="group text-left"
              transition={{ type: "spring", bounce: 0.1, duration: 0.4 }}
            >
              <div className="relative">
                <PostThumb count post={p} className="aspect-[4/5] w-full rounded-[4px] transition-transform duration-300 group-hover:scale-[1.015]" />
                {(p.format === "reels" || p.format === "stories") && (
                  <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
                    <Play className="size-3 fill-current" /> {FORMATS[p.format].label}
                  </span>
                )}
              </div>
              <p className="mt-2 truncate text-[14px] font-medium">{p.title}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-label-2">
                <StatusDot status={p.status} />
                <NetworkGlyph network={p.network} className="size-3" />
                {fmt.dayMonth(p.date)}
              </p>
            </motion.button>
          ))}
        </div>
      )}

      {open && client && <InstagramPreview post={open} client={client} open onClose={() => setOpen(null)} />}
    </>
  );
}
