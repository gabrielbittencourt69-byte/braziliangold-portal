"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { useNow, useStore } from "@/lib/store";
import { DAY, fmt, parseYmd, startOfDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Group } from "@/components/kit";
import type { ClientTask } from "@/lib/types";

const PARTS = ["Pergunte", "Mostre", "Finalize"];
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/** Número do mês nos arquivos de public/roteiro ("01" a "12"). */
const monthNo = (month: string) => {
  const i = MONTHS.indexOf(month);
  return i < 0 ? null : String(i + 1).padStart(2, "0");
};

/** Símbolo do mês (coração, cruz, árvore...), o mesmo do PDF dos roteiros. */
function MonthIcon({ month, className }: { month: string; className?: string }) {
  const n = monthNo(month);
  if (!n) return null;
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-xl bg-[#3a3631]", className)}>
      <Image src={`/roteiro/icone-${n}.svg`} alt="" width={121} height={121} unoptimized className="size-[86%]" />
    </span>
  );
}

/** Quadro em forma de celular que mostra como fica cada parte do vídeo. */
function Frame({ part, month, cta = "Link na bio", className }: { part: number; month: string; cta?: string; className?: string }) {
  const src = part === 0 ? "pergunte" : part === 2 ? "finalize" : `mostre-${monthNo(month) ?? "01"}`;
  return (
    <span className={cn("@container relative block aspect-[69.7/117.5] shrink-0 overflow-hidden rounded-[14px] bg-[#4a4641] ring-2 ring-label/25", className)}>
      <Image src={`/roteiro/${src}.svg`} alt="" width={140} height={236} unoptimized className="size-full object-cover" />
      {part === 2 && (
        <span className="absolute inset-x-[9%] bottom-[8%] rounded-full border border-[#0a0a0a] bg-white py-[3%] text-center text-[11cqw] leading-tight font-semibold whitespace-nowrap text-[#0a0a0a]">{cta}</span>
      )}
    </span>
  );
}

/** As três partes do vídeo lado a lado: no celular, o quadro fica à esquerda do texto. */
export function Storyboard({ month, cta, steps }: { month: string; cta?: string; steps: { title: string; note?: string }[] }) {
  return (
    <ol className="grid gap-7 sm:grid-cols-3 sm:gap-6">
      {steps.map((p, i) => (
        <li key={i} className="flex gap-4 sm:block">
          <Frame part={i} month={month} cta={cta} className="w-[92px] self-start sm:w-[132px]" />
          <div className="min-w-0 flex-1 sm:mt-4">
            <p className="text-[13px] font-semibold text-label-2">
              {i + 1}. {PARTS[i]}
            </p>
            <p className="mt-1 text-[17px] leading-snug font-medium tracking-[-0.015em]">{p.title}</p>
            {p.note && <p className="mt-1.5 text-[14px] text-label-2">{p.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function useClientTasks() {
  const { db, client } = useStore();
  return db.tasks.filter((t) => t.clientId === client?.id).sort((a, b) => a.recordFrom.localeCompare(b.recordFrom) || (a.publish ?? "").localeCompare(b.publish ?? ""));
}

/** "Gravar a partir de 4 de jan". Atrasado só depois da data de publicação. */
function Due({ task }: { task: ClientTask }) {
  const now = useNow(60_000);
  const today = startOfDay(new Date(now)).getTime();
  const days = Math.round((parseYmd(task.recordFrom).getTime() - today) / DAY);
  const late = !!task.publish && parseYmd(task.publish).getTime() < today;
  const when = late ? "atrasado" : days <= 0 ? "já pode gravar" : days === 1 ? "começa amanhã" : days <= 7 ? `faltam ${days} dias` : null;
  return (
    <span className={cn(late ? "text-danger" : days <= 0 ? "text-warn" : "text-label-2")}>
      Gravar a partir de {fmt.dayMonth(parseYmd(task.recordFrom))}
      {when && `, ${when}`}
    </span>
  );
}

export function TaskCheck({ task }: { task: ClientTask }) {
  const { checkTask } = useStore();
  const done = !!task.doneAt;
  const toggle = () => {
    try {
      checkTask(task.id, !done);
      if (!done) toast.success("Vídeo marcado como gravado", { description: task.title });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível marcar.");
    }
  };
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={`Vídeo gravado: ${task.script.month}, ${task.title}`}
      onClick={toggle}
      className="grid size-11 shrink-0 place-items-center"
    >
      <span
        className={cn(
          "grid size-7 place-items-center rounded-full transition-colors",
          done ? "bg-ok text-white" : "ring-[1.5px] ring-label-3 ring-inset hover:ring-label"
        )}
      >
        {done && <Check className="size-4" strokeWidth={3} />}
      </span>
    </button>
  );
}

/** Uma tarefa: check, mês e campanha; ao abrir, o roteiro completo. */
export function TaskItem({ task, defaultOpen = false }: { task: ClientTask; defaultOpen?: boolean }) {
  const { db } = useStore();
  const [open, setOpen] = useState(defaultOpen);
  const panel = useId();
  const s = task.script;
  const done = !!task.doneAt;
  const by = db.users.find((u) => u.id === task.doneBy)?.name;

  return (
    <article className="border-hairline [&:not(:last-child)]:border-b">
      <div className="flex items-center gap-2 py-4">
        <TaskCheck task={task} />
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen((o) => !o)} className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left">
          <MonthIcon month={s.month} className={cn("size-14 sm:size-[72px]", done && "opacity-50")} />
          <span className="min-w-0 flex-1">
            <span className={cn("block text-[26px] leading-none font-semibold tracking-[-0.035em] sm:text-[32px]", done && "text-label-2")}>{s.month}</span>
            <span className={cn("mt-1.5 block text-[15px] leading-snug font-medium sm:text-[16px]", done && "text-label-2 line-through decoration-1")}>{task.title}</span>
            <span className="mt-0.5 block text-[13px]">
              {done ? (
                <span className="text-label-2">
                  Gravado em {fmt.dayMonth(task.doneAt!)}
                  {by && `, por ${by.split(" ")[0]}`}
                </span>
              ) : (
                <Due task={task} />
              )}
            </span>
          </span>
          <span className="hidden text-[13px] text-label-2 sm:block">{open ? "Fechar" : "Ver roteiro"}</span>
          <ChevronDown className={cn("size-5 shrink-0 text-label-3 transition-transform", open && "rotate-180")} />
        </button>
      </div>

      {open && (
        <div id={panel} className="pb-8 sm:pl-[52px]">
          <div className="pt-3">
            <Storyboard month={s.month} cta={s.cta} steps={s.steps.map((p) => ({ title: `“${p.say}”`, note: p.do }))} />
          </div>
          <dl className="mt-7 grid gap-x-8 gap-y-4 border-t border-hairline pt-5 text-[14px] sm:grid-cols-2">
            {(
              [
                ["Data comemorativa", s.occasion],
                ["Separe antes", s.prep],
                ["Texto na tela", s.screenText],
                ["Convite do final", s.cta],
                ["Link da bio abre", s.bioLink],
                ["Gravar a partir de", fmt.weekdayDay(parseYmd(task.recordFrom))],
                ...(task.publish ? [["Publicar em", fmt.weekdayDay(parseYmd(task.publish))]] : []),
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12.5px] text-label-2">{k}</dt>
                <dd className="mt-0.5">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </article>
  );
}

/** Início: o próximo vídeo a gravar. Some quando o cliente não tem tarefas ou já fez todas. */
export function NextTask({ className }: { className?: string }) {
  const next = useClientTasks().find((t) => !t.doneAt);
  if (!next) return null;
  return (
    <Group
      className={className}
      title="Próximo vídeo para gravar"
      action={
        <Link href="/tarefas" className="micro hover:!text-label">
          Ver tarefas
        </Link>
      }
    >
      <div className="flex items-center gap-2 py-3">
        <TaskCheck task={next} />
        <Link href="/tarefas" className="flex min-w-0 flex-1 items-center gap-3 py-1">
          <MonthIcon month={next.script.month} className="size-14" />
          <span className="min-w-0 flex-1">
            <span className="block text-[24px] leading-none font-semibold tracking-[-0.03em]">{next.script.month}</span>
            <span className="mt-1 block text-[15px] font-medium">{next.title}</span>
            <span className="mt-0.5 block text-[13px]">
              <Due task={next} />
            </span>
          </span>
        </Link>
      </div>
    </Group>
  );
}
