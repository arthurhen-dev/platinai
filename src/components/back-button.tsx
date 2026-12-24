"use client";

import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { cn } from "@/lib/utils";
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

/** Fica no topo, ao lado da marca, na mesma linha do relógio e da foto: em qualquer tela e tema, o mesmo lugar. */
export function BackButton({ className }: { className?: string }) {
  const back = useBack();
  const path = usePathname();
  if (TABS.some((t) => t.href === path)) return null;
  return (
    <button
      type="button"
      onClick={back}
      className={cn(
        "fade-in pointer-events-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-control border border-line bg-bg/55 pl-3 pr-4 text-sm font-medium backdrop-blur-md transition-[background-color,scale] duration-150 hover:bg-bg/85 active:scale-[0.97] max-sm:w-10 max-sm:justify-center max-sm:px-0",
        className,
      )}
    >
      <ArrowLeft className="size-[1.125rem]" aria-hidden="true" /> <span className="max-sm:sr-only">Voltar</span>
    </button>
  );
}
