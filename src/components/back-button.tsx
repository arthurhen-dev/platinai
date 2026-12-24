"use client";

import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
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

const isTab = (path: string) => TABS.some((t) => t.href === path);
/** Páginas com a arte do jogo no topo: o botão desce para o meio da imagem, onde o olho e o mouse já estão. */
const hasArt = (path: string) => /^\/(jogo|explorar)\/\d+$/.test(path);

/** O botão em si, sem regra de quando aparece. */
export function BackFace({ className, ...props }: React.ComponentProps<"button">) {
  const back = useBack();
  return (
    <button
      type="button"
      onClick={back}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-2 rounded-control border border-line bg-bg/70 pl-3 pr-4 text-sm font-medium backdrop-blur-md transition-[background-color,scale] duration-150 hover:bg-bg/90 active:scale-[0.97] max-sm:w-10 max-sm:justify-center max-sm:px-0 pointer-coarse:h-11",
        className,
      )}
      {...props}
    >
      <ArrowLeft className="size-[1.125rem]" aria-hidden="true" /> <span className="max-sm:sr-only">Voltar</span>
    </button>
  );
}

/** O Voltar da tela grande: na coluna do conteúdo, alinhado com o título, e não no canto da janela. */
export function BackRow() {
  const path = usePathname();
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const { dataset } = document.documentElement;
    if (!row.current) return;
    // Rolou e ele saiu da tela? O do topo aparece no lugar, para voltar nunca pedir para subir a página.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete dataset.voltar;
      else dataset.voltar = "topo";
    }, { rootMargin: "-88px 0px 0px" });
    observer.observe(row.current);
    return () => {
      observer.disconnect();
      delete dataset.voltar;
    };
  }, [path]);
  if (isTab(path)) return null;
  return (
    <div ref={row} data-volta className={cn("w-fit max-lg:hidden", hasArt(path) ? "mt-(--art-back)" : "-mt-3 mb-5")}>
      <BackFace />
    </div>
  );
}

/** O do topo: no celular é o único; na tela grande, só aparece depois que o da página saiu da tela. */
export function BackButton({ className }: { className?: string }) {
  const path = usePathname();
  if (isTab(path)) return null;
  return <BackFace className={cn("back-top pointer-events-auto", className)} />;
}
