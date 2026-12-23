"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/app/actions";

/** Executa uma ação do servidor mostrando o erro quando ela falha. */
export function useAction() {
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ActionResult>, success?: string | (() => void)) =>
    start(async () => {
      try {
        const result = await action();
        if (!result?.ok) toast.error(result?.error ?? "Não foi possível salvar.");
        else if (typeof success === "string") toast.success(success);
        else success?.();
      } catch {
        toast.error("Sem conexão. Tente de novo.");
      }
    });
  return [pending, run] as const;
}
