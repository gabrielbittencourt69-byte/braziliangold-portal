"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function TagInput({ value, onChange, suggestions = [], placeholder }: { value: string[]; onChange: (v: string[]) => void; suggestions?: string[]; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  const id = useId();
  const add = (t: string) => {
    const s = t.trim();
    if (s && !value.includes(s)) onChange([...value, s]);
    setDraft("");
  };
  return (
    <div className={cn("flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-[11px] bg-fill px-2 py-1.5 focus-within:ring-2 focus-within:ring-brand/50")}>
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-full bg-surface py-0.5 pr-1 pl-2.5 text-[13px]">
          {t}
          <button type="button" aria-label={`Remover ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="grid size-4 place-items-center rounded-full text-label-2 hover:bg-fill">
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        list={id}
        value={draft}
        onChange={(e) => {
          const v = e.target.value;
          // Selecionar uma sugestão da lista adiciona na hora.
          if (suggestions.includes(v)) add(v);
          else setDraft(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft && add(draft)}
        placeholder={value.length ? "" : placeholder}
        className="min-w-[120px] flex-1 bg-transparent px-1 text-[15px] outline-none placeholder:text-label-3"
      />
      <datalist id={id}>
        {suggestions.filter((s) => !value.includes(s)).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}
