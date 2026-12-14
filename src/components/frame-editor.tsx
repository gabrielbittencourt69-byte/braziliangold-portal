"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, Eraser, ImagePlus, LoaderCircle, RotateCcw, RotateCw, Send, Undo2, ZoomIn, ZoomOut, Crosshair, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useMediaUrl, useStore } from "@/lib/store";
import { FRAME_FORMATS } from "@/lib/meta";
import { canvasToBlob, downloadBlob, loadImage } from "@/lib/image";
import { NothingFound, removeBackground, type RemoveBgStep } from "@/lib/remove-bg";
import { cn } from "@/lib/utils";
import { Button, Empty, IconButton, Media, Segmented } from "./kit";
import type { Frame, FrameFormat } from "@/lib/types";

interface T {
  x: number;
  y: number;
  zoom: number;
  rot: number; // graus
}
const RESET: T = { x: 0, y: 0, zoom: 1, rot: 0 };
const CHECKER = "bg-[repeating-conic-gradient(var(--fill-2)_0_25%,transparent_0_50%)] bg-[length:22px_22px]";

function draw(ctx: CanvasRenderingContext2D, W: number, H: number, photo: HTMLImageElement | null, frame: HTMLImageElement | null, t: T, bg: string | null) {
  ctx.clearRect(0, 0, W, H);
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }
  if (photo) {
    const base = Math.max(W / photo.naturalWidth, H / photo.naturalHeight);
    ctx.save();
    ctx.translate(W / 2 + t.x, H / 2 + t.y);
    ctx.rotate((t.rot * Math.PI) / 180);
    ctx.scale(base * t.zoom, base * t.zoom);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(photo, -photo.naturalWidth / 2, -photo.naturalHeight / 2);
    ctx.restore();
  }
  // A moldura PNG fica por cima da foto.
  if (frame) ctx.drawImage(frame, 0, 0, W, H);
}

export function FrameEditor() {
  const { db, client, can, addCatalogItems } = useStore();
  const [format, setFormat] = useState<FrameFormat>("feed");
  const frames = db.frames.filter((f) => f.clientId === client?.id && f.format === format);
  const [frameId, setFrameId] = useState<string | null>(null);
  const frame = frames.find((f) => f.id === frameId) ?? frames[0] ?? null;
  const frameUrl = useMediaUrl(frame?.src);

  const [original, setOriginal] = useState<HTMLImageElement | null>(null);
  // Recorte sem fundo: fica guardado para ir e voltar do original sem refazer.
  const [cut, setCut] = useState<HTMLImageElement | null>(null);
  const [useCut, setUseCut] = useState(false);
  const [cutting, setCutting] = useState<RemoveBgStep | null>(null);
  const cutJob = useRef(0);
  /** Cor atrás da foto recortada; null = transparente. */
  const [backdrop, setBackdrop] = useState<string | null>(null);
  const noBg = useCut && !!cut;
  const photo = noBg ? cut : original;
  const [photoName, setPhotoName] = useState("foto");
  const [loadedFrame, setLoadedFrame] = useState<{ url: string; img: HTMLImageElement } | null>(null);
  const frameImg = frameUrl && loadedFrame?.url === frameUrl ? loadedFrame.img : null;
  const [t, setT] = useState<T>(RESET);
  const [type, setType] = useState<"png" | "jpg">("jpg");
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; angle: number; mid: { x: number; y: number } } | null>(null);

  const { w: W, h: H, label, hint } = FRAME_FORMATS[format];
  // JPG não guarda transparência: sem cor escolhida, o fundo sai branco (e a prévia já mostra assim).
  const transparent = noBg && !backdrop && type === "png";
  const cutBg = transparent ? null : (backdrop ?? "#ffffff");

  useEffect(() => {
    let alive = true;
    if (!frameUrl) return;
    loadImage(frameUrl)
      .then((img) => alive && setLoadedFrame({ url: frameUrl, img }))
      .catch(() => toast.error("Não foi possível abrir a moldura."));
    return () => {
      alive = false;
    };
  }, [frameUrl]);

  // Redesenha a prévia (na resolução final).
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const id = requestAnimationFrame(() => draw(c.getContext("2d")!, W, H, photo, frameImg, t, noBg ? cutBg : "#1c1c1e"));
    return () => cancelAnimationFrame(id);
  }, [photo, frameImg, t, W, H, noBg, cutBg]);

  const dropCut = () => {
    cutJob.current++; // um recorte em andamento da foto anterior é descartado
    setCut(null);
    setUseCut(false);
    setCutting(null);
  };

  const cutBackground = async () => {
    if (!original) return;
    if (cut) {
      setUseCut(true);
      setType(backdrop ? type : "png");
      return;
    }
    const job = ++cutJob.current;
    setCutting({ type: "working" });
    try {
      const img = await removeBackground(original, (s) => cutJob.current === job && setCutting(s));
      if (cutJob.current !== job) return;
      setCut(img);
      setUseCut(true);
      if (!backdrop) setType("png");
    } catch (e) {
      if (cutJob.current !== job) return;
      console.error("remover fundo:", e);
      if (e instanceof NothingFound) toast.error(e.message, { description: "Tente uma foto com o assunto mais separado do fundo." });
      else toast.error("Não foi possível remover o fundo.", { description: "Confira a internet e tente de novo." });
    } finally {
      if (cutJob.current === job) setCutting(null);
    }
  };

  const openFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Escolha uma foto.");
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      setOriginal(img);
      dropCut();
      setPhotoName(file.name.replace(/\.[^.]+$/, ""));
      setT(RESET);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const scaleFactor = () => {
    const r = canvasRef.current!.getBoundingClientRect();
    return W / r.width;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!photo) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Alguns navegadores recusam a captura; o gesto continua funcionando sem ela.
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = null;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !photo) return;
    const k = scaleFactor();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      setT((s) => ({ ...s, x: s.x + (e.clientX - prev.x) * k, y: s.y + (e.clientY - prev.y) * k }));
    } else if (pts.length >= 2) {
      const [a, b] = pts;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const g = gesture.current;
      if (g) {
        setT((s) => ({
          x: s.x + (mid.x - g.mid.x) * k,
          y: s.y + (mid.y - g.mid.y) * k,
          zoom: Math.min(8, Math.max(0.3, s.zoom * (dist / g.dist))),
          rot: s.rot + (angle - g.angle),
        }));
      }
      gesture.current = { dist, angle, mid };
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId);
    gesture.current = null;
  };

  // Zoom com a roda do mouse / trackpad (precisa ser não passivo).
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      if (!photo) return;
      e.preventDefault();
      setT((s) => ({ ...s, zoom: Math.min(8, Math.max(0.3, s.zoom * Math.exp(-e.deltaY * 0.0015))) }));
    };
    c.addEventListener("wheel", onWheel, { passive: false });
    return () => c.removeEventListener("wheel", onWheel);
  }, [photo]);

  const render = useCallback(async () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    draw(c.getContext("2d")!, W, H, photo, frameImg, t, noBg ? cutBg : type === "jpg" ? "#000000" : null);
    return canvasToBlob(c, type === "jpg" ? "image/jpeg" : "image/png", 0.95);
  }, [W, H, photo, frameImg, t, type, noBg, cutBg]);

  const fileName = `${(client?.name ?? "imagem").toLowerCase().replace(/\s+/g, "-")}-${format}-${photoName}`.replace(/[^a-z0-9-]/gi, "");

  const save = async () => {
    setBusy(true);
    try {
      downloadBlob(await render(), `${fileName}.${type}`);
      toast.success("Imagem salva", { description: `${W} × ${H} px, ${type.toUpperCase()}` });
    } catch {
      toast.error("Não foi possível gerar a imagem.");
    } finally {
      setBusy(false);
    }
  };

  const sendToCatalog = async () => {
    setBusy(true);
    try {
      const blob = await render();
      const campaign = db.campaigns.find((c) => c.id === frame?.campaignId)?.name;
      addCatalogItems([
        {
          kind: "foto",
          title: `${photoName} com moldura ${frame?.name ?? ""}`.trim(),
          description: `Criado na Moldura, formato ${label.toLowerCase()} (${hint}).`,
          tags: { produto: [], colecao: [], campanha: campaign ? [campaign] : [] },
          src: blob,
        },
      ]);
      toast.success("Enviado para o Catálogo", { description: "A agência foi avisada." });
    } catch {
      toast.error("Não foi possível enviar.");
    } finally {
      setBusy(false);
    }
  };

  const groups = useMemo(() => {
    const m = new Map<string, Frame[]>();
    for (const f of frames) {
      const k = db.campaigns.find((c) => c.id === f.campaignId)?.name ?? "Uso geral";
      m.set(k, [...(m.get(k) ?? []), f]);
    }
    return [...m.entries()];
  }, [frames, db.campaigns]);

  if (!client) return null;
  const backdrops = [
    { label: "Transparente", color: null },
    { label: "Branco", color: "#ffffff" },
    { label: "Preto", color: "#000000" },
    { label: "Cor da marca", color: client.brandColor },
  ].filter((b, i, all) => all.findIndex((x) => x.color === b.color) === i);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-10">
      {/* Prévia */}
      <div className="min-w-0">
        <div className={cn("relative mx-auto", format === "stories" ? "max-w-[min(340px,100%)]" : "max-w-[520px]")}>
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={cn("block w-full touch-none rounded-[4px] shadow-[var(--shadow-float)] select-none", transparent ? CHECKER : "bg-fill", photo ? "cursor-grab active:cursor-grabbing" : "")}
            aria-label="Prévia da imagem com moldura. Arraste para posicionar, use dois dedos para zoom e rotação."
          />
          {cutting && (
            <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[4px] bg-black/60 px-6 text-center text-white">
              <LoaderCircle className="size-7 animate-spin" />
              <span className="text-[15px] font-medium">{cutting.type === "download" ? `Preparando o recorte… ${cutting.percent}%` : "Removendo o fundo…"}</span>
              <span className="text-[12.5px] text-white/75">{cutting.type === "download" ? "Só demora assim na primeira vez neste aparelho." : "Pode levar alguns segundos."}</span>
            </div>
          )}
          {!photo && (
            <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[4px] text-center text-white">
              <span className="grid size-14 place-items-center rounded-full bg-white/15 backdrop-blur">
                <ImagePlus className="size-7" />
              </span>
              <span className="text-[17px] font-semibold drop-shadow">Escolha sua foto</span>
              <span className="text-[13px] text-white/75 drop-shadow">Ela fica embaixo da moldura</span>
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => openFile(e.target.files?.[0])} />
            </label>
          )}
        </div>

        {photo && (
          <div className="mx-auto mt-5 max-w-[520px] space-y-4">
            <div className="flex items-center gap-3">
              <IconButton label="Diminuir zoom" onClick={() => setT((s) => ({ ...s, zoom: Math.max(0.3, s.zoom / 1.15) }))}>
                <ZoomOut />
              </IconButton>
              <input
                type="range"
                aria-label="Zoom"
                min={0.3}
                max={4}
                step={0.01}
                value={t.zoom}
                onChange={(e) => setT((s) => ({ ...s, zoom: Number(e.target.value) }))}
                className="flex-1 accent-[var(--brand)]"
              />
              <IconButton label="Aumentar zoom" onClick={() => setT((s) => ({ ...s, zoom: Math.min(8, s.zoom * 1.15) }))}>
                <ZoomIn />
              </IconButton>
            </div>
            <div className="flex items-center gap-3">
              <IconButton label="Girar 90° para a esquerda" onClick={() => setT((s) => ({ ...s, rot: s.rot - 90 }))}>
                <RotateCcw />
              </IconButton>
              <input
                type="range"
                aria-label="Rotação"
                min={-180}
                max={180}
                step={0.5}
                value={((((t.rot + 180) % 360) + 360) % 360) - 180}
                onChange={(e) => setT((s) => ({ ...s, rot: Number(e.target.value) }))}
                className="flex-1 accent-[var(--brand)]"
              />
              <IconButton label="Girar 90° para a direita" onClick={() => setT((s) => ({ ...s, rot: s.rot + 90 }))}>
                <RotateCw />
              </IconButton>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button size="sm" onClick={() => setT(RESET)}>
                <Crosshair /> Centralizar
              </Button>
              <label>
                <span className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[3px] bg-fill px-3 text-[13px] font-medium hover:bg-fill-2">
                  <ImagePlus className="size-[1.1em]" /> Trocar foto
                </span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => openFile(e.target.files?.[0])} />
              </label>
              <Button
                size="sm"
                variant="plain"
                className="hover:text-danger"
                onClick={() => {
                  setOriginal(null);
                  dropCut();
                  setPhotoName("foto");
                  setT(RESET);
                }}
              >
                <Trash2 /> Remover foto
              </Button>
            </div>
            <p className="text-center text-[12px] text-label-3">Arraste para posicionar. No celular, use dois dedos para ampliar e girar.</p>
          </div>
        )}
      </div>

      {/* Passos */}
      <div className="space-y-6">
        <section>
          <h2 className="mb-2.5 text-[15px] font-semibold">1. Formato</h2>
          <Segmented
            className="w-full"
            value={format}
            onChange={(f) => {
              setFormat(f);
              setFrameId(null);
              setT((s) => ({ ...s, x: 0, y: 0 }));
            }}
            options={(Object.keys(FRAME_FORMATS) as FrameFormat[]).map((f) => ({ value: f, label: FRAME_FORMATS[f].label }))}
          />
          <p className="mt-1.5 px-1 text-[12px] text-label-2">{hint} px</p>
        </section>

        <section>
          <h2 className="mb-2.5 text-[15px] font-semibold">2. Moldura</h2>
          {frames.length === 0 ? (
            <div className="rounded-[4px] bg-surface">
              <Empty title="Nenhuma moldura neste formato" text={can("frames.manage") ? "Cadastre uma em Gerenciar molduras." : "A agência ainda não cadastrou molduras para este formato."} />
            </div>
          ) : (
            <div className="space-y-3">
              {groups.map(([name, fs]) => (
                <div key={name}>
                  <p className="mb-1.5 px-1 text-[12px] text-label-2">{name}</p>
                  <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 xl:mx-0 xl:flex-wrap xl:px-0">
                    {fs.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setFrameId(f.id)}
                        className={cn(
                          "shrink-0 overflow-hidden rounded-[4px] bg-[repeating-conic-gradient(var(--fill-2)_0_25%,transparent_0_50%)] bg-[length:12px_12px] ring-offset-2 ring-offset-canvas transition-shadow",
                          frame?.id === f.id ? "ring-2 ring-brand" : "ring-1 ring-hairline"
                        )}
                        aria-label={`Moldura ${f.name}`}
                        aria-pressed={frame?.id === f.id}
                      >
                        <Media src={f.src} className={cn("object-cover", format === "stories" ? "h-28 w-[63px]" : format === "quadrado" ? "size-20" : "h-24 w-[77px]")} />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-2.5 text-[15px] font-semibold">3. Foto</h2>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-surface text-[15px] font-medium hover:bg-fill">
                <ImagePlus className="size-[18px] text-brand" /> Galeria
              </span>
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => openFile(e.target.files?.[0])} />
            </label>
            <label>
              <span className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-surface text-[15px] font-medium hover:bg-fill">
                <Camera className="size-[18px] text-brand" /> Câmera
              </span>
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => openFile(e.target.files?.[0])} />
            </label>
          </div>
          {noBg ? (
            <div className="mt-2 rounded-[4px] bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-medium">Fundo removido</p>
                <Button size="sm" variant="plain" onClick={() => setUseCut(false)}>
                  <Undo2 /> Voltar ao original
                </Button>
              </div>
              <p className="mt-2 mb-2 text-[12px] text-label-2">Cor atrás da foto</p>
              <div className="flex flex-wrap items-center gap-2">
                {backdrops.map((b) => (
                  <button
                    key={b.label}
                    type="button"
                    title={b.label}
                    aria-label={b.label}
                    aria-pressed={backdrop === b.color}
                    onClick={() => {
                      setBackdrop(b.color);
                      if (!b.color) setType("png");
                    }}
                    style={b.color ? { background: b.color } : undefined}
                    className={cn(
                      "size-9 rounded-full ring-offset-2 ring-offset-surface",
                      !b.color && "bg-[repeating-conic-gradient(var(--fill-2)_0_25%,transparent_0_50%)] bg-[length:10px_10px]",
                      backdrop === b.color ? "ring-2 ring-label" : "ring-1 ring-hairline"
                    )}
                  />
                ))}
                <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-fill px-3 text-[13px] font-medium hover:bg-fill-2">
                  <input type="color" aria-label="Escolher outra cor" value={backdrop ?? "#ffffff"} onChange={(e) => setBackdrop(e.target.value)} className="size-5 cursor-pointer border-0 bg-transparent p-0" />
                  Outra cor
                </label>
              </div>
            </div>
          ) : (
            <Button className="mt-2 w-full" disabled={!original || !!cutting} onClick={cutBackground}>
              <Eraser /> {cutting ? "Removendo o fundo…" : "Remover fundo da foto"}
            </Button>
          )}
        </section>

        <section className={cn(!photo && "opacity-40")}>
          <h2 className="mb-2.5 text-[15px] font-semibold">4. Salvar</h2>
          <Segmented
            size="sm"
            className="mb-3"
            value={type}
            onChange={setType}
            options={[
              { value: "jpg", label: "JPG" },
              { value: "png", label: "PNG" },
            ]}
          />
          {noBg && !backdrop && (
            <p className="-mt-1 mb-3 px-1 text-[12px] text-label-2">{type === "png" ? "O PNG sai com o fundo transparente." : "JPG não tem transparência: o fundo sai branco."}</p>
          )}
          <div className="grid gap-2">
            <Button variant="primary" size="lg" disabled={!photo || busy || !!cutting} onClick={save}>
              <Download /> Salvar imagem
            </Button>
            <Button size="lg" disabled={!photo || busy || !!cutting} onClick={sendToCatalog}>
              <Send /> Enviar para o Catálogo
            </Button>
          </div>
          <p className="mt-2 px-1 text-[12px] text-label-2">
            Arquivo final em {W} × {H} px, gerado no seu aparelho, sem perda de qualidade.
          </p>
        </section>
      </div>
    </div>
  );
}
