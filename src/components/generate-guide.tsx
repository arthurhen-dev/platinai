"use client";

import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";

export function GenerateGuide({ appId, apiName }: { appId: number; apiName: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "running" | "none">("idle");
  async function run() {
    setState("running");
    try {
      const res = await fetch("/api/guides", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ appId, apiName }) });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Não foi possível gerar o roteiro.");
      if (body.status === "not_found") return setState("none");
      router.refresh();
      setState("idle");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerar o roteiro.");
      setState("idle");
    }
  }
  if (state === "none") {
    return <p className="text-ink-2">Nenhuma fonte confiável encontrada. O roteiro não foi salvo.</p>;
  }
  return (
    <div>
      <Button variant="primary" onClick={run} disabled={state === "running"}>
        <Sparkles /> {state === "running" ? "Pesquisando fontes" : apiName ? "Gerar roteiro" : "Gerar roteiro de platina"}
      </Button>
      <p className="mt-2 text-sm text-ink-3" aria-live="polite">
        {state === "running" ? "A geração pode levar alguns minutos. Mantenha esta tela aberta." : "Gerado por IA a partir de fontes da internet."}
      </p>
    </div>
  );
}
