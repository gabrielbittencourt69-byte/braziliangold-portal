"use client";

import { useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { FRAME_FORMATS } from "@/lib/meta";
import { blobToImage } from "@/lib/image";
import { Button, Field, inputCls, Media, Modal, PageHeader, Segmented } from "@/components/kit";
import { FrameEditor } from "@/components/frame-editor";
import type { FrameFormat } from "@/lib/types";

export default function MolduraPage() {
  const { can } = useStore();
  const [tab, setTab] = useState<"editor" | "gerenciar">("editor");
  return (
    <>
      <PageHeader title="Moldura" subtitle="Coloque sua foto em uma moldura da campanha e baixe pronta para postar." />
      {can("frames.manage") && (
        <Segmented
          className="mb-6"
          value={tab}
          onChange={setTab}
          options={[
            { value: "editor", label: "Usar moldura" },
            { value: "gerenciar", label: "Gerenciar molduras" },
          ]}
        />
      )}
      {tab === "editor" || !can("frames.manage") ? <FrameEditor /> : <FrameManager />}
    </>
  );
}

function FrameManager() {
  const { db, client, addFrame, removeFrame } = useStore();
  const [adding, setAdding] = useState(false);
  const frames = db.frames.filter((f) => f.clientId === client?.id);
  const campaigns = db.campaigns.filter((c) => c.clientId === client?.id);

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-[14px] text-label-2">PNG com transparência, no tamanho exato do formato. A área transparente é onde a foto do cliente aparece.</p>
        <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
          <Upload /> Nova moldura
        </Button>
      </div>
      {(Object.keys(FRAME_FORMATS) as FrameFormat[]).map((f) => {
        const list = frames.filter((x) => x.format === f);
        return (
          <section key={f} className="mb-8">
            <h2 className="mb-3 text-[17px] font-semibold">
              {FRAME_FORMATS[f].label} <span className="text-[14px] font-normal text-label-2">{FRAME_FORMATS[f].hint}</span>
            </h2>
            {list.length === 0 ? (
              <p className="text-[14px] text-label-2">Nenhuma moldura.</p>
            ) : (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {list.map((fr) => (
                  <div key={fr.id} className="group">
                    <div className="relative overflow-hidden rounded-[4px] bg-[repeating-conic-gradient(var(--fill-2)_0_25%,transparent_0_50%)] bg-[length:14px_14px]">
                      <Media src={fr.src} className="w-full" />
                      <button
                        aria-label={`Remover ${fr.name}`}
                        onClick={() => {
                          removeFrame(fr.id);
                          toast("Moldura removida");
                        }}
                        className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 max-lg:opacity-100"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    <p className="mt-1.5 truncate text-[13px] font-medium">{fr.name}</p>
                    <p className="truncate text-[12px] text-label-2">{campaigns.find((c) => c.id === fr.campaignId)?.name ?? "Uso geral"}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
      {adding && <AddFrameModal onClose={() => setAdding(false)} onSave={(f) => { addFrame(f); setAdding(false); toast.success("Moldura cadastrada"); }} campaigns={campaigns} />}
    </>
  );
}

function AddFrameModal({
  onClose,
  onSave,
  campaigns,
}: {
  onClose: () => void;
  onSave: (f: { name: string; format: FrameFormat; campaignId?: string; src: Blob }) => void;
  campaigns: { id: string; name: string }[];
}) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [format, setFormat] = useState<FrameFormat>("feed");
  const [campaignId, setCampaignId] = useState("");
  const [warn, setWarn] = useState("");

  const choose = async (f?: File) => {
    if (!f) return;
    if (f.type !== "image/png") {
      setWarn("Use um arquivo PNG com transparência.");
      return;
    }
    setFile(f);
    setName((n) => n || f.name.replace(/\.png$/i, ""));
    const img = await blobToImage(f);
    const match = (Object.keys(FRAME_FORMATS) as FrameFormat[]).find((k) => Math.abs(FRAME_FORMATS[k].h / FRAME_FORMATS[k].w - img.naturalHeight / img.naturalWidth) < 0.02);
    if (match) {
      setFormat(match);
      setWarn(img.naturalWidth !== FRAME_FORMATS[match].w ? `O arquivo tem ${img.naturalWidth} × ${img.naturalHeight} px e será ajustado para ${FRAME_FORMATS[match].hint}.` : "");
    } else setWarn(`O arquivo tem ${img.naturalWidth} × ${img.naturalHeight} px, proporção diferente dos formatos. Ele será esticado.`);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Nova moldura"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!file || !name.trim()} onClick={() => file && onSave({ name: name.trim(), format, campaignId: campaignId || undefined, src: file })}>
            Cadastrar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[4px] border border-dashed border-label-3 px-4 py-8 text-center text-[14px] text-label-2 hover:bg-fill">
          <Upload className="size-5" />
          {file ? file.name : "Escolher PNG"}
          <input type="file" accept="image/png" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
        </label>
        {warn && <p className="text-[13px] text-warn">{warn}</p>}
        <Field label="Nome">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Natal verde e ouro" />
        </Field>
        <Field label="Formato">
          <Segmented className="w-full" value={format} onChange={setFormat} options={(Object.keys(FRAME_FORMATS) as FrameFormat[]).map((f) => ({ value: f, label: FRAME_FORMATS[f].label }))} />
        </Field>
        <Field label="Campanha">
          <select className={inputCls} value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
            <option value="">Uso geral</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  );
}
