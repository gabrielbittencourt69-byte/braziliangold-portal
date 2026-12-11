"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Menu suspenso nativo com aparência de "pill" (melhor experiência no celular). */
export function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T | "";
  onChange: (v: T | "") => void;
  options: { value: T; label: string }[];
}) {
  const active = value !== "";
  const current = options.find((o) => o.value === value)?.label;
  return (
    <label
      className={cn(
        "relative inline-flex h-8 shrink-0 items-center gap-1 rounded-full pr-2.5 pl-3.5 text-[13px] font-medium transition-colors",
        active ? "bg-ink text-on-ink" : "bg-surface text-label ring-1 ring-hairline ring-inset hover:bg-fill"
      )}
    >
      {active ? current : label}
      <ChevronDown className="size-3.5 opacity-70" />
      <select aria-label={label} className="absolute inset-0 cursor-pointer opacity-0" value={value} onChange={(e) => onChange(e.target.value as T | "")}>
        <option value="">{`Todos: ${label.toLowerCase()}`}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
