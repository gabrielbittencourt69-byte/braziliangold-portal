"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, ExternalLink, FileVideo, ImagePlus, Link2, Search, Settings2, Stamp, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { mediaUrl, useStore } from "@/lib/store";
import { applyWatermark, downloadBlob, drawWatermark, loadImage, srcToBlob } from "@/lib/image";
import { jewelArt } from "@/lib/art";
import { fmt } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Button, Empty, Field, inputCls, Media, Modal, Segmented } from "./kit";
import { FilterSelect } from "./filter-select";
import { TagInput } from "./tag-input";
import type { CatalogItem, Watermark } from "@/lib/types";

type Tags = CatalogItem["tags"];
const emptyTags = (): Tags => ({ produto: [], colecao: [], campanha: [] });

function useSuggestions() {
  const { db, client } = useStore();
  return useMemo(() => {
    const products = db.products.filter((p) => p.clientId === client?.id);
    const items = db.catalog.filter((c) => c.clientId === client?.id);
    const uniq = (a: string[]) => [...new Set(a)].sort((x, y) => x.localeCompare(y, "pt-BR"));
    return {
      produto: uniq([...products.map((p) => p.name), ...items.flatMap((i) => i.tags.produto)]),
      colecao: uniq([...products.map((p) => p.collection), ...items.flatMap((i) => i.tags.colecao)]),
      campanha: uniq([...db.campaigns.filter((c) => c.clientId === client?.id).map((c) => c.name), ...items.flatMap((i) => i.tags.campanha)]),
    };
  }, [db, client]);
}

function TagFields({ tags, onChange }: { tags: Tags; onChange: (t: Tags) => void }) {
  const s = useSuggestions();
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Produto">
        <TagInput value={tags.produto} onChange={(v) => onChange({ ...tags, produto: v })} suggestions={s.produto} placeholder="Anel Aurora" />
      </Field>
      <Field label="Coleção">
        <TagInput value={tags.colecao} onChange={(v) => onChange({ ...tags, colecao: v })} suggestions={s.colecao} placeholder="Aurora" />
      </Field>
      <Field label="Campanha">
        <TagInput value={tags.campanha} onChange={(v) => onChange({ ...tags, campanha: v })} suggestions={s.campanha} placeholder="Natal 2026" />
      </Field>
    </div>
  );
}

export function MaterialsTab() {
  const { db, client, me, can, addCatalogItems, removeCatalogItem } = useStore();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"" | "foto" | "video" | "link">("");
  const [tagF, setTagF] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [linkOpen, setLinkOpen] = useState(false);
  const [wmOpen, setWmOpen] = useState(false);
  const [open, setOpen] = useState<CatalogItem | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = db.catalog.filter((c) => c.clientId === client?.id);
  const allTags = useMemo(() => [...new Set(items.flatMap((i) => [...i.tags.produto, ...i.tags.colecao, ...i.tags.campanha]))].sort(), [items]);
  const list = items.filter((i) => {
    const q = query.trim().toLowerCase();
    const text = `${i.title} ${i.description} ${[...i.tags.produto, ...i.tags.colecao, ...i.tags.campanha].join(" ")}`.toLowerCase();
    return (!q || text.includes(q)) && (!kind || i.kind === kind) && (!tagF || [...i.tags.produto, ...i.tags.colecao, ...i.tags.campanha].includes(tagF));
  });

  const pick = (fl: FileList | null) => {
    const arr = Array.from(fl ?? []).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (arr.length) setFiles(arr);
    else if (fl?.length) toast.error("Envie fotos ou vídeos.");
  };

  if (!client || !me) return null;

  return (
    <>
      {can("catalog.upload") && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files);
          }}
          className={cn(
            "mb-6 flex flex-col items-center gap-3 rounded-[4px] border-2 border-dashed px-6 py-8 text-center transition-colors sm:flex-row sm:text-left",
            dragging ? "border-brand bg-brand-soft" : "border-hairline bg-surface"
          )}
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
            <ImagePlus className="size-6" />
          </span>
          <div className="flex-1">
            <p className="text-[17px] font-semibold">Envie fotos e vídeos para a agência</p>
            <p className="text-[14px] text-label-2">Arraste vários arquivos de uma vez ou escolha do celular.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => inputRef.current?.click()}>
              <Upload /> Escolher arquivos
            </Button>
            <Button onClick={() => setLinkOpen(true)}>
              <Link2 /> Adicionar link
            </Button>
          </div>
          <input ref={inputRef} type="file" accept="image/*,video/*" multiple className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-label-3" />
          <input className={cn(inputCls, "h-9 bg-surface py-0 pl-9")} placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <FilterSelect label="Tipo" value={kind} onChange={setKind} options={[{ value: "foto", label: "Fotos" }, { value: "video", label: "Vídeos" }, { value: "link", label: "Links" }]} />
        <FilterSelect label="Tag" value={tagF} onChange={setTagF} options={allTags.map((t) => ({ value: t, label: t }))} />
        {can("watermark.config") && (
          <Button size="sm" variant="plain" className="ml-auto" onClick={() => setWmOpen(true)}>
            <Stamp /> Marca d&apos;água {client.watermark.enabled ? "ligada" : "desligada"}
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="tile">
          <Empty title={items.length ? "Nada encontrado" : "Catálogo vazio"} text={items.length ? "Tente outra busca." : "Envie as primeiras fotos para a agência."} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {list.map((i) => (
            <button key={i.id} onClick={() => setOpen(i)} className="group text-left">
              {i.kind === "link" ? (
                <div className="flex aspect-[4/5] flex-col justify-between rounded-[4px] bg-surface p-4">
                  <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand">
                    <Link2 className="size-5" />
                  </span>
                  <p className="line-clamp-2 text-[13px] break-all text-label-2">{i.url?.replace(/^https?:\/\//, "")}</p>
                </div>
              ) : (
                <div className="relative overflow-hidden rounded-[4px]">
                  <Media src={i.src} className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]" video={i.kind === "video"} />
                  {i.kind === "video" && (
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[11px] text-white">
                      <FileVideo className="size-3" /> Vídeo
                    </span>
                  )}
                </div>
              )}
              <p className="mt-2 truncate text-[14px] font-medium">{i.title}</p>
              <p className="truncate text-[12px] text-label-2">
                {db.users.find((u) => u.id === i.createdBy)?.name}, {fmt.dayMonth(i.createdAt)}
              </p>
            </button>
          ))}
        </div>
      )}

      {files.length > 0 && <UploadModal files={files} onClose={() => setFiles([])} onDone={(n) => { setFiles([]); toast.success(n === 1 ? "Material enviado" : `${n} materiais enviados`, { description: "A agência foi avisada." }); }} />}

      <LinkModal
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        onSave={(item) => {
          addCatalogItems([item]);
          setLinkOpen(false);
          toast.success("Link adicionado ao catálogo");
        }}
      />

      {wmOpen && <WatermarkModal onClose={() => setWmOpen(false)} />}

      {open && (
        <Modal open onClose={() => setOpen(null)} title={open.title} size="lg">
          <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_260px]">
            {open.kind === "link" ? (
              <a href={open.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-[4px] bg-fill p-5 text-brand">
                <ExternalLink className="size-5 shrink-0" />
                <span className="break-all">{open.url}</span>
              </a>
            ) : (
              <Media src={open.src} className="max-h-[70dvh] w-full rounded-[4px] bg-black object-contain" video={open.kind === "video"} controls />
            )}
            <div className="space-y-4 text-[14px]">
              {open.description && <p>{open.description}</p>}
              {(["produto", "colecao", "campanha"] as const).map((k) =>
                open.tags[k].length ? (
                  <div key={k}>
                    <p className="mb-1 text-[12px] text-label-2">{{ produto: "Produto", colecao: "Coleção", campanha: "Campanha" }[k]}</p>
                    <div className="flex flex-wrap gap-1">
                      {open.tags[k].map((t) => (
                        <span key={t} className="rounded-full bg-fill px-2.5 py-0.5 text-[13px]">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null
              )}
              <p className="text-label-2">
                Enviado por {db.users.find((u) => u.id === open.createdBy)?.name} em {fmt.full(open.createdAt)}
                {open.watermarked ? ", com marca d'água" : ""}.
              </p>
              <div className="flex flex-col gap-2">
                {open.src && (
                  <Button
                    variant="primary"
                    onClick={async () => {
                      const b = await srcToBlob(open.src!);
                      const ext = b.type.includes("png") ? "png" : b.type.includes("svg") ? "svg" : b.type.includes("video") ? "mp4" : "jpg";
                      downloadBlob(b, `${open.title}.${ext}`);
                    }}
                  >
                    <Download /> Baixar
                  </Button>
                )}
                {(open.createdBy === me.id || can("catalog.delete.any")) && (
                  <Button
                    variant="plain"
                    className="text-danger hover:bg-danger/10"
                    onClick={() => {
                      removeCatalogItem(open.id);
                      setOpen(null);
                      toast("Material removido");
                    }}
                  >
                    <Trash2 /> Remover do catálogo
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function UploadModal({ files, onClose, onDone }: { files: File[]; onClose: () => void; onDone: (n: number) => void }) {
  const { client, addCatalogItems, can } = useStore();
  const [titles, setTitles] = useState(() => files.map((f) => f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ")));
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<Tags>(emptyTags);
  const [wm, setWm] = useState(client?.watermark.enabled ?? false);
  const [busy, setBusy] = useState(false);
  const previews = files.map((f) => mediaUrl(f));
  const hasImages = files.some((f) => f.type.startsWith("image/"));

  const submit = async () => {
    if (!client) return;
    setBusy(true);
    try {
      const items = await Promise.all(
        files.map(async (f, i) => {
          const isVideo = f.type.startsWith("video/");
          const src: Blob = !isVideo && wm ? await applyWatermark(f, client, client.watermark) : f;
          return {
            kind: (isVideo ? "video" : "foto") as CatalogItem["kind"],
            title: titles[i].trim() || f.name,
            description,
            tags,
            src,
            watermarked: !isVideo && wm,
          };
        })
      );
      addCatalogItems(items);
      onDone(items.length);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={files.length === 1 ? "Enviar material" : `Enviar ${files.length} materiais`}
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={busy} onClick={submit}>
            {busy ? "Enviando…" : "Enviar para a agência"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          {files.map((f, i) => (
            <div key={i} className="flex items-center gap-3">
              {f.type.startsWith("video/") ? (
                <span className="grid size-14 shrink-0 place-items-center rounded-[4px] bg-fill text-label-2">
                  <FileVideo className="size-5" />
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previews[i]} alt="" className="size-14 shrink-0 rounded-[4px] object-cover" />
              )}
              <input
                className={inputCls}
                aria-label={`Título do arquivo ${i + 1}`}
                value={titles[i]}
                onChange={(e) => setTitles((t) => t.map((x, k) => (k === i ? e.target.value : x)))}
              />
            </div>
          ))}
        </div>
        <Field label="Descrição">
          <textarea className={inputCls} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: fotos do ensaio de novembro, usar no Natal" />
        </Field>
        <TagFields tags={tags} onChange={setTags} />
        {hasImages && (
          <label className="flex items-center justify-between gap-3 rounded-[4px] bg-fill px-4 py-3">
            <span>
              <span className="block text-[15px] font-medium">Aplicar marca d&apos;água</span>
              <span className="block text-[13px] text-label-2">
                Logo da marca{can("watermark.config") ? ", na posição e opacidade configuradas" : ""}.
              </span>
            </span>
            <Toggle checked={wm} onChange={setWm} label="Aplicar marca d'água" />
          </label>
        )}
      </div>
    </Modal>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors", checked ? "bg-ok" : "bg-fill-2")}
    >
      <span className={cn("absolute top-0.5 left-0.5 size-[27px] rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.2)] transition-transform", checked && "translate-x-5")} />
    </button>
  );
}

function LinkModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (item: Omit<CatalogItem, "id" | "clientId" | "createdAt" | "createdBy">) => void }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<Tags>(emptyTags);
  const valid = /^https?:\/\/\S+\.\S+/.test(url.trim());
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adicionar link"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            disabled={!valid || !title.trim()}
            onClick={() => {
              onSave({ kind: "link", url: url.trim(), title: title.trim(), description, tags });
              setUrl("");
              setTitle("");
              setDescription("");
              setTags(emptyTags());
            }}
          >
            Adicionar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Endereço" hint="Drive, WeTransfer, site, referência.">
          <input className={inputCls} type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" autoFocus />
        </Field>
        <Field label="Título">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Fotos do ensaio Aurora" />
        </Field>
        <Field label="Descrição">
          <textarea className={inputCls} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <TagFields tags={tags} onChange={setTags} />
      </div>
    </Modal>
  );
}

function WatermarkModal({ onClose }: { onClose: () => void }) {
  const { client, updateWatermark } = useStore();
  const [wm, setWm] = useState<Watermark>(client!.watermark);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const c = canvasRef.current;
      if (!c || !client) return;
      const img = await loadImage(jewelArt({ bg: "creme", piece: "anel", w: 1080, h: 1350 }));
      if (!alive) return;
      const ctx = c.getContext("2d")!;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      if (wm.enabled) await drawWatermark(ctx, c.width, c.height, client, wm);
    })();
    return () => {
      alive = false;
    };
  }, [wm, client]);

  const positions: { v: Watermark["position"]; label: string }[] = [
    { v: "top-left", label: "Superior esquerda" },
    { v: "top-right", label: "Superior direita" },
    { v: "center", label: "Centro" },
    { v: "bottom-left", label: "Inferior esquerda" },
    { v: "bottom-right", label: "Inferior direita" },
  ];

  return (
    <Modal
      open
      onClose={onClose}
      title="Marca d'água"
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            onClick={() => {
              updateWatermark(wm);
              onClose();
              toast.success("Marca d'água salva");
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
        <canvas ref={canvasRef} width={540} height={675} className="w-full rounded-[4px] bg-fill" aria-label="Prévia da marca d'água" />
        <div className="space-y-5">
          <label className="flex items-center justify-between gap-3">
            <span className="text-[15px] font-medium">Aplicar nas fotos enviadas</span>
            <Toggle checked={wm.enabled} onChange={(v) => setWm({ ...wm, enabled: v })} label="Aplicar marca d'água" />
          </label>
          <Field label="Posição">
            <Segmented
              size="sm"
              className="flex w-full flex-wrap"
              value={wm.position}
              onChange={(v) => setWm({ ...wm, position: v })}
              options={positions.map((p) => ({ value: p.v, label: p.label.replace("Superior", "Sup.").replace("Inferior", "Inf.") }))}
            />
          </Field>
          <Field label={`Opacidade: ${Math.round(wm.opacity * 100)}%`}>
            <input type="range" min={0.1} max={1} step={0.05} value={wm.opacity} onChange={(e) => setWm({ ...wm, opacity: Number(e.target.value) })} className="w-full accent-[var(--brand)]" />
          </Field>
          <p className="flex items-start gap-2 text-[13px] text-label-2">
            <Settings2 className="mt-0.5 size-4 shrink-0" />
            O logo usado é o da marca. Na Fase 2, ele poderá ser trocado em Marca.
          </p>
        </div>
      </div>
    </Modal>
  );
}
