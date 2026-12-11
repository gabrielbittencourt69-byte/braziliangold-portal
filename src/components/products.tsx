"use client";

import { useState } from "react";
import { ExternalLink, ImagePlus, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button, Empty, Field, inputCls, Media, Modal } from "./kit";
import type { MediaSrc, Product } from "@/lib/types";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function ProductsTab() {
  const { db, client, can, posts } = useStore();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const products = db.products
    .filter((p) => p.clientId === client?.id)
    .filter((p) => `${p.name} ${p.sku} ${p.collection}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-label-3" />
          <input className={cn(inputCls, "h-9 bg-surface py-0 pl-9")} placeholder="Buscar por nome, SKU ou coleção" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {can("products.manage") && (
          <Button size="sm" variant="primary" className="ml-auto" onClick={() => setEditing({})}>
            <Plus /> Novo produto
          </Button>
        )}
      </div>

      {products.length === 0 ? (
        <div className="tile">
          <Empty title="Nenhum produto" text="Cadastre as peças para vincular aos posts e preparar as tags do Instagram Shopping." />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {products.map((p) => {
            const used = posts.filter((x) => x.productIds.includes(p.id)).length;
            return (
              <button key={p.id} onClick={() => setEditing(p)} className="group overflow-hidden tile text-left">
                <Media src={p.photos[0]} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]" alt={p.name} />
                <div className="p-3">
                  <p className="truncate text-[14px] font-medium">{p.name}</p>
                  <p className="text-[12px] text-label-2">
                    {p.sku}, {p.collection}
                  </p>
                  <p className="mt-1.5 flex items-baseline justify-between text-[14px]">
                    <span className="font-semibold tabular-nums">{brl(p.price)}</span>
                    {used > 0 && <span className="text-[12px] text-label-2">{used} post{used > 1 ? "s" : ""}</span>}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {editing && <ProductModal product={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ProductModal({ product, onClose }: { product: Partial<Product>; onClose: () => void }) {
  const { can, saveProduct, removeProduct } = useStore();
  const editable = can("products.manage");
  const [p, setP] = useState({
    name: product.name ?? "",
    sku: product.sku ?? "",
    collection: product.collection ?? "",
    material: product.material ?? "Ouro amarelo 18K",
    price: product.price ?? 0,
    storeUrl: product.storeUrl ?? "",
    photos: (product.photos ?? []) as MediaSrc[],
  });
  const set = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) => setP((x) => ({ ...x, [k]: v }));
  const isNew = !product.id;

  if (!editable) {
    return (
      <Modal open onClose={onClose} title={product.name} size="lg">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="grid grid-cols-2 gap-2">
            {p.photos.map((ph, i) => (
              <Media key={i} src={ph} className={cn("w-full rounded-[4px] object-cover", i === 0 ? "col-span-2 aspect-square" : "aspect-square")} />
            ))}
          </div>
          <dl className="space-y-3 text-[15px]">
            {[
              ["SKU", p.sku],
              ["Coleção", p.collection],
              ["Material", p.material],
              ["Preço", brl(p.price)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[13px] text-label-2">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
            {p.storeUrl && (
              <a href={p.storeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand">
                Ver na loja <ExternalLink className="size-4" />
              </a>
            )}
          </dl>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "Novo produto" : "Editar produto"}
      size="lg"
      footer={
        <>
          {!isNew && (
            <Button
              variant="plain"
              className="mr-auto text-danger hover:bg-danger/10"
              onClick={() => {
                removeProduct(product.id!);
                onClose();
                toast("Produto removido");
              }}
            >
              <Trash2 /> Remover
            </Button>
          )}
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            disabled={!p.name.trim() || !p.sku.trim()}
            onClick={() => {
              saveProduct(product.id ? { ...p, id: product.id } : p);
              onClose();
              toast.success(isNew ? "Produto cadastrado" : "Produto salvo");
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-label-2">Fotos</span>
          <div className="flex flex-wrap gap-2">
            {p.photos.map((ph, i) => (
              <div key={i} className="relative">
                <Media src={ph} className="size-20 rounded-[4px] object-cover" />
                <button aria-label="Remover foto" onClick={() => set("photos", p.photos.filter((_, k) => k !== i))} className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-label text-canvas">
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            <label className="grid size-20 cursor-pointer place-items-center rounded-[4px] border border-dashed border-label-3 text-label-2 hover:bg-fill">
              <ImagePlus className="size-5" />
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => set("photos", [...p.photos, ...Array.from(e.target.files ?? [])])} />
            </label>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome">
            <input className={inputCls} value={p.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Código / SKU">
            <input className={inputCls} value={p.sku} onChange={(e) => set("sku", e.target.value.toUpperCase())} />
          </Field>
          <Field label="Coleção">
            <input className={inputCls} value={p.collection} onChange={(e) => set("collection", e.target.value)} />
          </Field>
          <Field label="Material">
            <input className={inputCls} value={p.material} onChange={(e) => set("material", e.target.value)} />
          </Field>
          <Field label="Preço (R$)">
            <input className={inputCls} type="number" min={0} step="0.01" inputMode="decimal" value={p.price || ""} onChange={(e) => set("price", Number(e.target.value))} />
          </Field>
          <Field label="Link da loja">
            <input className={inputCls} type="url" value={p.storeUrl} onChange={(e) => set("storeUrl", e.target.value)} placeholder="https://" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
