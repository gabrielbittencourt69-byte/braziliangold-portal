"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import { ArrowUpRight, Aperture } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import type { ArtRequest, RequestStatus } from "@/lib/types";
import { SpotlightText } from "@/components/spotlight-text";

const INTERESTS = ["Feed", "Stories", "Reels", "Campanhas", "Fotografia de produto", "Tráfego pago", "Outro"];

const STATUS: Record<RequestStatus, string> = {
  novo: "Recebido",
  producao: "Em produção",
  entregue: "Entregue",
};

const mono = "font-mono uppercase tracking-[0.06em]";
const label = `${mono} text-[10.5px] text-label-2`;
const field =
  "mt-3 w-full border-0 border-b border-hairline bg-transparent pb-2 text-[17px] text-label outline-none transition-colors placeholder:text-label-3 focus:border-label sm:text-[18px]";

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return <span className="text-label-3">{now ? now.toLocaleTimeString("pt-BR") : "--:--:--"}</span>;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) +
  " · " +
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export default function PedidoPage() {
  const { me, client, db, createRequest, setRequestStatus } = useStore();
  const [name, setName] = useState(me?.name ?? "");
  const [interests, setInterests] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [confidential, setConfidential] = useState(false);
  const [error, setError] = useState("");

  const requests = useMemo(
    () => db.requests.filter((r) => r.clientId === client?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [db.requests, client?.id]
  );

  if (!me || !client) return null;
  const isAgency = me.role === "agency";
  const open = requests.filter((r) => r.status !== "entregue").length;

  const toggle = (i: string) => setInterests((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Informe o seu nome.");
    if (!interests.length) return setError("Escolha ao menos uma área de interesse.");
    if (!message.trim()) return setError("Conte um pouco sobre a arte que você precisa.");
    setError("");
    createRequest({ requesterName: name.trim(), interests, message: message.trim(), confidential });
    toast.success("Solicitação enviada para a agência.");
    setInterests([]);
    setMessage("");
    setConfidential(false);
  };

  return (
    <div className="starfield relative -mx-4 -mt-6 min-h-[calc(100dvh-56px)] px-4 pt-6 pb-16 sm:-mx-6 sm:-mt-8 sm:px-6 sm:pt-8 lg:-mx-10 lg:px-10">
      {/* Linha de topo em mono, como uma ficha técnica. */}
      <div className={`${mono} flex items-center justify-between text-[10.5px] text-label`}>
        <span className="tracking-[0.3em]">{client.name}</span>
        <span>
          São Paulo, <Clock />
        </span>
        <span className="hidden text-label-2 sm:inline">{isAgency ? "Pedidos" : "Pedido de arte"}</span>
      </div>

      {/* Bloco de texto repetido ocupando toda a largura; a luz do mouse revela o texto. O texto curto fica embaixo. */}
      <div className="mt-14 grid gap-8 lg:mt-10">
        <p className={`${mono} order-2 max-w-[34ch] text-[11.5px] leading-[1.5] text-label-2`}>
          {isAgency ? (
            <>
              {"// Tudo o que o cliente pediu."}
              <br />
              Avance cada pedido e o cliente é avisado na hora.
            </>
          ) : (
            <>
              {"// Precisa de uma arte?"}
              <br />
              Marque o que deseja, conte a ideia e a agência começa a produzir.
            </>
          )}
        </p>
        <motion.div
          className="order-1"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        >
          <SpotlightText lines={isAgency ? ["Pedidos", `${open} em aberto`] : [`${client.name} ·`, "Vamos criar o que vem aí"]} />
        </motion.div>
      </div>

      {!isAgency && (
        <form onSubmit={submit} className="mt-16 border-t border-hairline lg:mt-20">
          <div className="grid border-b border-hairline sm:grid-cols-[minmax(0,1fr)_280px]">
            <label className="block border-hairline py-6 sm:border-r sm:pr-6">
              <span className={label}>Seu nome *</span>
              <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="[ Seu nome ]" autoComplete="name" />
            </label>
            <div className="flex items-center py-6 sm:pl-6">
              <button
                type="submit"
                className="group flex h-12 w-full items-center justify-between rounded-full border border-hairline bg-fill/60 px-5 text-[15px] text-label transition-colors hover:bg-ink hover:text-on-ink"
              >
                Solicitar
                <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.6} />
              </button>
            </div>
          </div>

          <div className="grid border-b border-hairline lg:grid-cols-2">
            <fieldset className="border-hairline py-6 lg:border-r lg:pr-6">
              <legend className={`${label} float-left`}>Área de interesse *</legend>
              <div className="clear-left flex flex-wrap gap-1.5 pt-5">
                {INTERESTS.map((i) => {
                  const on = interests.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(i)}
                      className={`${mono} h-8 border px-2.5 text-[10.5px] transition-colors ${on ? "border-label bg-label text-canvas" : "border-hairline text-label hover:border-label-2"}`}
                    >
                      {i}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className="block py-6 lg:pl-6">
              <span className={label}>Conte sobre a arte *</span>
              <textarea
                className={`${field} min-h-[44px] resize-none`}
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="[ Objetivo, datas, referências ]"
              />
            </label>
          </div>

          <div className="grid gap-4 py-5 lg:grid-cols-2 lg:items-center">
            <label className={`${mono} flex cursor-pointer items-center gap-3 text-[10.5px] text-label`}>
              <input
                type="checkbox"
                checked={confidential}
                onChange={(e) => setConfidential(e.target.checked)}
                className="size-3.5 appearance-none border border-label-2 bg-transparent checked:border-label checked:bg-label"
              />
              *Este pedido precisa de sigilo.
            </label>
            <p className={`${mono} text-[9.5px] leading-relaxed text-label-3 lg:pl-6`}>
              Não inclua senhas, dados bancários ou informações sensíveis no pedido.
            </p>
          </div>
          {error && (
            <p role="alert" className={`${mono} text-[11px] text-danger`}>
              {error}
            </p>
          )}
        </form>
      )}

      <RequestList requests={requests} isAgency={isAgency} onStatus={setRequestStatus} />
    </div>
  );
}

function RequestList({
  requests,
  isAgency,
  onStatus,
}: {
  requests: ArtRequest[];
  isAgency: boolean;
  onStatus: (id: string, s: RequestStatus) => void;
}) {
  return (
    <section className="mt-16">
      <div className={`${mono} flex items-baseline justify-between border-b border-hairline pb-3 text-[10.5px]`}>
        <span className="text-label">{isAgency ? "Pedidos" : "Solicitações"}</span>
        <span className="text-label-3">{String(requests.length).padStart(2, "0")}</span>
      </div>

      {requests.length === 0 ? (
        <p className={`${mono} py-10 text-[11px] text-label-3`}>{isAgency ? "Nenhum pedido deste cliente ainda." : "Você ainda não fez nenhuma solicitação."}</p>
      ) : (
        <ul>
          {requests.map((r) => (
            <li key={r.id} className="grid gap-3 border-b border-hairline py-5 lg:grid-cols-[120px_minmax(0,1fr)_auto] lg:items-start lg:gap-8">
              <div className={`${mono} text-[10.5px] text-label-3`}>
                {fmt(r.createdAt)}
                {isAgency && <div className="mt-1 text-label-2 normal-case">{r.requesterName}</div>}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1.5">
                  {r.interests.map((i) => (
                    <span key={i} className={`${mono} border border-hairline px-2 py-1 text-[9.5px] text-label-2`}>
                      {i}
                    </span>
                  ))}
                  {r.confidential && <span className={`${mono} border border-label px-2 py-1 text-[9.5px] text-label`}>Sigiloso</span>}
                </div>
                <p className="mt-2.5 text-[16px] leading-snug text-label">{r.message}</p>
                <Link href={`/imageframe?pedido=${r.id}`} className={`${mono} mt-3 inline-flex items-center gap-1.5 text-[10px] text-label-2 hover:text-label`}>
                  <Aperture className="size-3.5" /> Abrir no ImageFrame
                </Link>
              </div>
              {isAgency ? (
                <div className="flex gap-1" role="group" aria-label="Situação do pedido">
                  {(Object.keys(STATUS) as RequestStatus[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={r.status === s}
                      onClick={() => onStatus(r.id, s)}
                      className={`${mono} h-8 border px-2.5 text-[10px] transition-colors ${r.status === s ? "border-label bg-label text-canvas" : "border-hairline text-label-2 hover:border-label-2 hover:text-label"}`}
                    >
                      {STATUS[s]}
                    </button>
                  ))}
                </div>
              ) : (
                <span className={`${mono} inline-flex items-center gap-2 text-[10.5px] ${r.status === "entregue" ? "text-label-3" : "text-label"}`}>
                  <span className={`size-1.5 rounded-full ${r.status === "novo" ? "bg-label-2" : r.status === "producao" ? "bg-label" : "bg-label-3"}`} />
                  {STATUS[r.status]}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
