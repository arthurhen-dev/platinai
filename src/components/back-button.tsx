"use client";

import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { TABS } from "./nav";

/** Para onde ir quando não há tela anterior, como ao abrir o app direto em um jogo. */
export function parentOf(path: string) {
  const [area, appId, apiName] = path.split("/").filter(Boolean);
  if (area === "jogo") return apiName ? `/jogo/${appId}` : "/biblioteca";
  if (area === "explorar" && appId) return "/explorar";
  return "/painel";
}

interface Entries {
  currentEntry: { index: number } | null;
  entries: () => { url: string | null }[];
}

/** Volta para a tela anterior. Trocar de aba ou de filtro não conta como tela. */
export function useBack() {
  const router = useRouter();
  const path = usePathname();
  return useCallback(() => {
    const history = (window as unknown as { navigation?: Entries }).navigation;
    const now = history?.currentEntry?.index ?? -1;
    if (history && now >= 0) {
      const list = history.entries();
      for (let i = now - 1; i >= 0; i--) {
        const url = list[i].url;
        if (url && new URL(url).pathname !== location.pathname) return window.history.go(i - now);
      }
      return router.push(parentOf(path));
    }
    if (window.history.length > 1) router.back();
    else router.push(parentOf(path));
  }, [router, path]);
}

/** O mesmo botão, no mesmo lugar, em toda tela que não está na barra principal. */
export function BackButton() {
  const back = useBack();
  const path = usePathname();
  if (TABS.some((t) => t.href === path)) return null;
  return (
    <button type="button" onClick={back} className="mb-3 -ml-3 inline-flex h-10 items-center gap-2 rounded-md bg-bg/70 px-3 text-sm hover:bg-bg">
      <ArrowLeft className="size-4" aria-hidden="true" /> Voltar
    </button>
  );
}
