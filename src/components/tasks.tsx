"use client";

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
      <div className="flex items-center gap-2 py-3">
        <TaskCheck task={task} />
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen((o) => !o)} className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] text-label-2">
              {s.month} <span className="text-label-3">· {s.occasion}</span>
            </span>
            <span className={cn("block text-[18px] leading-snug font-medium tracking-[-0.02em]", done && "text-label-2 line-through decoration-1")}>{task.title}</span>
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
          <ol className="space-y-6 pt-2">
            {s.steps.map((p, i) => (
              <li key={i}>
                <p className="text-[13px] font-medium text-label-2">
                  {i + 1}. {PARTS[i]}
                </p>
                <p className="mt-1 max-w-[52ch] text-[19px] leading-snug font-medium tracking-[-0.015em]">“{p.say}”</p>
                <p className="mt-1.5 max-w-[60ch] text-[14px] text-label-2">{p.do}</p>
              </li>
            ))}
          </ol>
          <dl className="mt-7 grid gap-x-8 gap-y-4 border-t border-hairline pt-5 text-[14px] sm:grid-cols-2">
            {(
              [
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
        <Link href="/tarefas" className="min-w-0 flex-1 py-1">
          <span className="block text-[12.5px] text-label-2">{next.script.month}</span>
          <span className="block text-[16px] font-medium tracking-[-0.015em]">{next.title}</span>
          <span className="mt-0.5 block text-[13px]">
            <Due task={next} />
          </span>
        </Link>
      </div>
    </Group>
  );
}
