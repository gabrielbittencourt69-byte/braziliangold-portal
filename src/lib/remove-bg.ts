import { blobToImage, canvasToBlob } from "./image";
import type { RemoveBgReply, RemoveBgRequest } from "./remove-bg.worker";

const SIZE = 1024;
/** Lado maior do recorte: acima disso alguns celulares não conseguem abrir o canvas. */
const MAX_SIDE = 3000;

export type RemoveBgStep = { type: "download"; percent: number } | { type: "working" };

let worker: Worker | null = null;
let seq = 0;

function askMask(pixels: Uint8ClampedArray<ArrayBuffer>, onStep: (s: RemoveBgStep) => void) {
  const w = (worker ??= new Worker(new URL("./remove-bg.worker.ts", import.meta.url), { type: "module" }));
  const id = ++seq;
  return new Promise<Uint8ClampedArray<ArrayBuffer>>((resolve, reject) => {
    const stop = () => {
      w.removeEventListener("message", onMessage);
      w.removeEventListener("error", onError);
    };
    const onMessage = (e: MessageEvent<RemoveBgReply>) => {
      const m = e.data;
      if (m.id !== id) return;
      if (m.type === "download" || m.type === "working") return onStep(m);
      stop();
      if (m.type === "done") resolve(m.mask);
      else reject(new Error(m.message));
    };
    const onError = (e: ErrorEvent) => {
      stop();
      w.terminate();
      if (worker === w) worker = null;
      reject(new Error(e.message || "O recorte parou de responder."));
    };
    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError);
    w.postMessage({ id, pixels } satisfies RemoveBgRequest, [pixels.buffer]);
  });
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  return { c, ctx };
}

/** Devolve a mesma foto, na mesma posição e proporção, com o fundo transparente. */
export async function removeBackground(photo: HTMLImageElement, onStep: (s: RemoveBgStep) => void): Promise<HTMLImageElement> {
  const small = makeCanvas(SIZE, SIZE);
  // Branco por baixo: partes já transparentes de um PNG não podem virar preto.
  small.ctx.fillStyle = "#fff";
  small.ctx.fillRect(0, 0, SIZE, SIZE);
  small.ctx.drawImage(photo, 0, 0, SIZE, SIZE);
  const mask = await askMask(small.ctx.getImageData(0, 0, SIZE, SIZE).data as Uint8ClampedArray<ArrayBuffer>, onStep);

  let found = 0;
  const alpha = new ImageData(SIZE, SIZE);
  for (let i = 0; i < mask.length; i++) {
    alpha.data[i * 4 + 3] = mask[i];
    if (mask[i] > 128) found++;
  }
  if (found < mask.length * 0.002) throw new NothingFound();
  small.ctx.putImageData(alpha, 0, 0);

  const k = Math.min(1, MAX_SIDE / Math.max(photo.naturalWidth, photo.naturalHeight));
  const full = makeCanvas(Math.round(photo.naturalWidth * k), Math.round(photo.naturalHeight * k));
  full.ctx.drawImage(photo, 0, 0, full.c.width, full.c.height);
  full.ctx.globalCompositeOperation = "destination-in";
  full.ctx.drawImage(small.c, 0, 0, full.c.width, full.c.height);
  return blobToImage(await canvasToBlob(full.c, "image/png"));
}

export class NothingFound extends Error {
  constructor() {
    super("Não encontrei um produto ou pessoa em destaque nesta foto.");
  }
}
