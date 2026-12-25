"use client";

import { Check, ListPlus, Plus, X } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { addSteps, removeStep, updateStep, type ActionResult } from "@/app/actions";
import type { ChecklistItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/field";

type Change = { type: "toggle"; id: string } | { type: "remove"; id: string } | { type: "add"; bodies: string[] };

export function Checklist({ appId, apiName, items, guideSteps }: { appId: number; apiName: string; items: ChecklistItem[]; guideSteps: string[] }) {
  const [text, setText] = useState("");
  const [, start] = useTransition();
  const [list, change] = useOptimistic(items, (current, c: Change) => {
    if (c.type === "toggle") return current.map((i) => (i.id === c.id ? { ...i, done: !i.done } : i));
    if (c.type === "remove") return current.filter((i) => i.id !== c.id);
    return [...current, ...c.bodies.map((body, i) => ({ id: `novo-${i}`, body, done: false, position: 1e6 + i }))];
  });
  const apply = (c: Change, action: () => Promise<ActionResult>) =>
    start(async () => {
      change(c);
      const result = await action().catch(() => ({ ok: false as const, error: "Sem conexão. Tente novamente." }));
      if (!result.ok) toast.error(result.error);
    });
  const toggle = (i: ChecklistItem) => apply({ type: "toggle", id: i.id }, () => updateStep({ id: i.id, done: !i.done }));

  const done = list.filter((i) => i.done).length;
  const missing = guideSteps.filter((s) => !list.some((i) => i.body === s));
  return (
    <div>
      {list.length > 0 && (
        <p className="nums mb-2 text-sm text-ink-2" aria-live="polite">
          {done} de {list.length} {list.length === 1 ? "passo concluído" : "passos concluídos"}
        </p>
      )}
      <ul>
        {list.map((i) => (
          <li key={i.id} className="group flex items-start gap-3 border-b border-line">
            <button
              type="button"
              role="checkbox"
              aria-checked={i.done}
              disabled={i.id.startsWith("novo-")}
              onClick={() => toggle(i)}
              className="flex min-h-11 min-w-0 flex-1 items-start gap-3 py-2.5 text-left"
            >
              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-sm border", i.done ? "plate border-transparent text-bg" : "border-edge")}>
                {i.done && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className={cn("min-w-0 break-words", i.done && "text-ink-3 line-through")}>{i.body}</span>
            </button>
            <button
              type="button"
              onClick={() => apply({ type: "remove", id: i.id }, () => removeStep(i.id))}
              disabled={i.id.startsWith("novo-")}
              className="mt-1 grid size-9 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-raise hover:text-ink"
              aria-label={`Remover passo: ${i.body}`}
            >
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      {missing.length > 0 && (
        <Button className="mt-3" onClick={() => apply({ type: "add", bodies: missing }, () => addSteps({ appId, apiName, bodies: missing }))}>
          <ListPlus /> Usar os passos do roteiro
        </Button>
      )}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const body = text.trim();
          if (!body) return;
          setText("");
          apply({ type: "add", bodies: [body] }, () => addSteps({ appId, apiName, bodies: [body] }));
        }}
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Adicionar passo" aria-label="Novo passo" />
        <Button type="submit" size="icon" aria-label="Adicionar passo">
          <Plus />
        </Button>
      </form>
    </div>
  );
}
