"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Escolha de uma opção só, uma embaixo da outra. */
export function OptionList<T extends string>({
  legend,
  name,
  value,
  options,
  onPick,
}: {
  legend: string;
  name: string;
  value: T;
  options: readonly { id: T; label: string; icon?: React.ReactNode; /** No fim da linha */ detail?: React.ReactNode }[];
  onPick: (id: T) => void;
}) {
  return (
    <fieldset className="group-box grid gap-1 p-2">
      <legend className="sr-only">{legend}</legend>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <label
            key={o.id}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-3 py-2 sm:px-4 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-blue-ink",
              on ? "bg-cta text-on-cta" : "hover:bg-raise",
            )}
          >
            <input type="radio" name={name} className="sr-only" checked={on} onChange={() => onPick(o.id)} />
            {o.icon}
            <span className="min-w-0 flex-1 font-medium">{o.label}</span>
            {o.detail && <span className={cn("shrink-0 text-sm", !on && "text-ink-2")}>{o.detail}</span>}
            <Check className={cn("size-5 shrink-0", !on && "invisible")} aria-hidden="true" />
          </label>
        );
      })}
    </fieldset>
  );
}
