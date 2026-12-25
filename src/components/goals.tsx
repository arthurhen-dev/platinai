"use client";

import { X } from "lucide-react";
import { useRef } from "react";
import { addCompletionGoal, removeCompletionGoal } from "@/app/actions";
import { Button } from "./ui/button";
import { Input, Select } from "./ui/field";
import { useAction } from "./use-action";

export function GoalForm() {
  const [pending, run] = useAction();
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        run(
          () =>
            addCompletionGoal({
              kind: data.get("kind") as "games" | "achievements",
              target: Number(data.get("target")),
              deadline: String(data.get("deadline") || "") || null,
            }),
          () => form.current?.reset(),
        );
      }}
    >
      <label className="grid gap-1 text-xs text-ink-2">
        Quantidade
        <Input name="target" type="number" inputMode="numeric" min={1} max={1000000} required placeholder="10" className="w-24" />
      </label>
      <label className="grid gap-1 text-xs text-ink-2">
        Tipo
        <Select name="kind" wrap="w-44">
          <option value="games">Jogos platinados</option>
          <option value="achievements">Conquistas</option>
        </Select>
      </label>
      <label className="grid gap-1 text-xs text-ink-2">
        Prazo (opcional)
        <Input name="deadline" type="date" className="w-40" />
      </label>
      <Button type="submit" disabled={pending}>
        Criar meta
      </Button>
    </form>
  );
}

export function RemoveGoal({ id, name }: { id: string; name: string }) {
  const [pending, run] = useAction();
  return (
    <Button variant="quiet" size="icon" className="-mr-2 -mt-2" aria-label={`Remover meta: ${name}`} title="Remover meta" disabled={pending} onClick={() => run(() => removeCompletionGoal(id))}>
      <X />
    </Button>
  );
}
