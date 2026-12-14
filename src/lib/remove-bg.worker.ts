/**
 * Recorta o fundo de uma foto no próprio aparelho (a foto não sai do navegador).
 * Recebe a foto já reduzida para 1024 × 1024 e devolve só a máscara (0 = fundo, 255 = assunto).
 * Modelo, licença e origem: public/modelos/LEIA-ME.txt
 */
import * as ort from "onnxruntime-web/wasm";

const MODEL_URL = "/modelos/recorte-v1.onnx";
const SIZE = 1024;

// Mais de uma linha de processamento exigiria isolar o site inteiro (COOP/COEP).
ort.env.wasm.numThreads = 1;

export type RemoveBgRequest = { id: number; pixels: Uint8ClampedArray<ArrayBuffer> };
export type RemoveBgReply =
  | { id: number; type: "download"; percent: number }
  | { id: number; type: "working" }
  | { id: number; type: "done"; mask: Uint8ClampedArray<ArrayBuffer> }
  | { id: number; type: "error"; message: string };

const post = (m: RemoveBgReply, transfer: Transferable[] = []) =>
  (self as unknown as { postMessage: (m: RemoveBgReply, t: Transferable[]) => void }).postMessage(m, transfer);

async function download(onPercent: (p: number) => void) {
  const r = await fetch(new URL(MODEL_URL, self.location.origin));
  if (!r.ok || !r.body) throw new Error(`Modelo indisponível (${r.status}).`);
  // Com compressão o tamanho informado não bate com o recebido: aí limita em 99%.
  const total = Number(r.headers.get("content-length")) || 46_540_236;
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  let last = -1;
  const reader = r.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    const p = Math.min(99, Math.floor((got / total) * 100));
    if (p !== last) onPercent((last = p));
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

let loaded: Promise<ort.InferenceSession> | null = null;

function load(onPercent: (p: number) => void) {
  return (loaded ??= download(onPercent)
    .then((bytes) => ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] }))
    .catch((e) => {
      // Sem isto, uma falha de internet ficaria guardada e toda nova tentativa falharia.
      loaded = null;
      throw e;
    }));
}

self.addEventListener("message", async (e: MessageEvent<RemoveBgRequest>) => {
  const { id, pixels } = e.data;
  try {
    const session = await load((percent) => post({ id, type: "download", percent }));
    post({ id, type: "working" });

    const n = SIZE * SIZE;
    const input = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) input[c * n + i] = pixels[i * 4 + c] / 255 - 0.5;

    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]) });
    const raw = out[session.outputNames[0]].data as Float32Array;

    const mask = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) mask[i] = raw[i] * 255;
    post({ id, type: "done", mask }, [mask.buffer]);
  } catch (err) {
    post({ id, type: "error", message: err instanceof Error ? err.message : String(err) });
  }
});
