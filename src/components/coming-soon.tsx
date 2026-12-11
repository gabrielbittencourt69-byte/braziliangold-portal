"use client";

import type { LucideIcon } from "lucide-react";
import { PageHeader } from "./kit";

export function ComingSoon({ title, phase, icon: Icon, intro, items }: { title: string; phase: 2 | 3; icon: LucideIcon; intro: string; items: string[] }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="max-w-2xl tile p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-[4px] bg-lime text-lime-ink">
            <Icon className="size-[22px]" />
          </span>
          <p className="text-[13px] text-label-2">Em breve, na Fase {phase}</p>
        </div>
        <p className="mt-5 text-[17px] leading-relaxed">{intro}</p>
        <ul className="mt-5 space-y-2.5">
          {items.map((t) => (
            <li key={t} className="flex gap-3 text-[15px] text-label-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-lime ring-1 ring-black/10" />
              {t}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
