"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/app/actions";

/** Quanto tempo dá para se arrepender. */
const REGRET = 9000;

async function attempt(action: () => Promise<ActionResult>) {
  const result = await action().catch(() => ({ ok: false as const, error: "Sem conexão. Tente novamente." }));
  if (!result?.ok) toast.error(result?.error ?? "Não foi possível salvar. Tente novamente.");
  return Boolean(result?.ok);
}

/** Aviso do que acabou de mudar, com o caminho de volta. */
export function undoable(message: string, undo: () => Promise<ActionResult>) {
  toast.success(message, { duration: REGRET, action: { label: "Desfazer", onClick: () => void attempt(undo) } });
}

/** Executa uma ação do servidor mostrando o erro quando ela falha. */
export function useAction() {
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ActionResult>, success?: string | (() => void)) =>
    start(async () => {
      if (!(await attempt(action))) return;
      if (typeof success === "string") toast.success(success);
      else success?.();
    });
  return [pending, run] as const;
}
