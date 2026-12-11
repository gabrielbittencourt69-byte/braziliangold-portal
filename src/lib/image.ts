import { logoSvg } from "./art";
import { isStorageRef, storageUrl } from "./supabase/media";
import type { Client, Watermark } from "./types";

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    // Arquivos do Supabase Storage vêm de outro domínio; sem isso o canvas não pode exportar.
    if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível abrir a imagem."));
    img.src = src;
  });
}

export async function blobToImage(blob: Blob) {
  const url = URL.createObjectURL(blob);
  try {
    return await loadImage(url);
  } finally {
    // A imagem já foi decodificada; a URL pode ser liberada depois do uso.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao gerar a imagem."))), type, quality));
}

/** Desenha a marca d'água em um canvas já preenchido. */
export async function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number, client: Client, wm: Watermark) {
  // A marca d'água é clara sobre a foto: usa a versão branca do logo quando existe.
  const raw = client.logoDarkUrl ?? client.logoUrl;
  const logoSrc = raw && isStorageRef(raw) ? storageUrl(raw) : raw;
  const logo = await loadImage(logoSrc ?? logoSvg(client.logoText, "#ffffff"));
  const lw = w * 0.26;
  const lh = lw * (logo.naturalHeight / logo.naturalWidth || 0.25);
  const m = w * 0.04;
  const pos = {
    "top-left": [m, m],
    "top-right": [w - lw - m, m],
    "bottom-left": [m, h - lh - m],
    "bottom-right": [w - lw - m, h - lh - m],
    center: [(w - lw) / 2, (h - lh) / 2],
  }[wm.position];
  ctx.save();
  ctx.globalAlpha = wm.opacity;
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = w * 0.01;
  ctx.drawImage(logo, pos[0], pos[1], lw, lh);
  ctx.restore();
}

/** Aplica a marca d'água e limita o lado maior a 2400 px para manter o catálogo leve. */
export async function applyWatermark(file: Blob, client: Client, wm: Watermark): Promise<Blob> {
  const img = await blobToImage(file);
  const max = 2400;
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k);
  const h = Math.round(img.naturalHeight * k);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  await drawWatermark(ctx, w, h, client, wm);
  const png = file.type === "image/png";
  return canvasToBlob(canvas, png ? "image/png" : "image/jpeg", 0.92);
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function srcToBlob(src: string | Blob): Promise<Blob> {
  if (src instanceof Blob) return src;
  const url = isStorageRef(src) ? storageUrl(src) : src;
  if (!url) throw new Error("Arquivo ainda carregando. Tente de novo em instantes.");
  const r = await fetch(url);
  if (!r.ok) throw new Error("Não foi possível baixar o arquivo.");
  return r.blob();
}

export { canvasToBlob };
