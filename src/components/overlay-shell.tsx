"use client";

import { LayoutGrid, Pin, Settings, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { CardPlacer } from "./card-placer";
import { desktop, useDesktop } from "./desktop";
import { SizedCard, useFocus } from "./focus-card";
import { Mark } from "./logo";
import { useNowPlaying } from "./now-playing";
import { LiveProvider } from "./overlay-live";
import { Button } from "./ui/button";

const DEFAULT_KEYS = { toggle: "Shift+F1", pin: "Shift+F2", step: "Shift+F3" };

/** Moldura do painel: fundo escurecido, para o jogo continuar visível, e a janela no centro. */
export function OverlayFrame({ children, small }: { children: React.ReactNode; small?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;
      // Com uma janela interna aberta, o Esc fecha primeiro ela.
      if (e.key === "Escape" && !typing && !e.defaultPrevented && !document.querySelector('[role="dialog"][data-state="open"]')) desktop()?.hide();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="grid h-dvh place-items-center bg-black/60" onMouseDown={(e) => e.target === e.currentTarget && desktop()?.hide()}>
      <div
        className={cn(
          "overlay-in flex h-dvh w-full flex-col glow overflow-hidden border-edge md:rounded-lg md:border",
          small ? "md:h-auto md:max-h-[90dvh] md:w-[27rem]" : "md:h-[min(50rem,90dvh)] md:w-[min(82rem,94vw)]",
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function OverlayWindowButtons() {
  const state = useDesktop();
  if (!state) return null;
  return (
    <>
      <Button variant="quiet" size="icon" aria-label="Configurações de overlay" title="Configurações de overlay" onClick={() => desktop()?.settings()}>
        <Settings />
      </Button>
      <Button variant="quiet" size="icon" aria-label="Fechar overlay" title={`Fechar (${state.shortcuts.toggle})`} onClick={() => desktop()?.hide()}>
        <X />
      </Button>
    </>
  );
}

export function OverlayShell({ demo, children }: { demo: boolean; children: React.ReactNode }) {
  const state = useDesktop();
  // Fora do programa de PC, usa o jogo que a Steam informa no perfil.
  const steam = useNowPlaying(!demo && !state);
  const running = state ? state.appId : (steam?.appId ?? null);
  return (
    <LiveProvider running={running}>
      <Shell demo={demo} running={running}>
        {children}
      </Shell>
    </LiveProvider>
  );
}

function Shell({ demo, running, children }: { demo: boolean; running: number | null; children: React.ReactNode }) {
  const state = useDesktop();
  const router = useRouter();
  const path = usePathname();
  const keys = state?.shortcuts ?? DEFAULT_KEYS;
  const card = state?.mode === "card";
  const { focus, flash } = useFocus(running, Boolean(state) && state?.mode !== "hidden");

  // Troca de tela só quando o jogo muda, para não atrapalhar quem está lendo outra coisa.
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (running && running !== last.current && !path.startsWith(`/overlay/${running}`)) router.push(`/overlay/${running}`);
    last.current = running;
  }, [running, path, router]);

  // Dados podem ter mudado no celular enquanto o painel estava fechado.
  const mode = state?.mode;
  useEffect(() => {
    if (mode === "panel") router.refresh();
  }, [mode, router]);

  if (card) return <SizedCard size={state.card?.size ?? 1} focus={focus} flash={flash} running={running} shortcuts={keys} />;
  if (state?.mode === "place") return <CardPlacer state={state} focus={focus} />;
  return (
    <OverlayFrame key={mode}>
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line pl-4 pr-2">
        <Link href={running ? `/overlay/${running}` : "/overlay"} className="mr-4 flex h-full shrink-0 items-center gap-2" aria-label="Platin.ai, jogo aberto">
          <Mark className="size-6" />
          <span className="display hidden sm:inline">Platin.ai</span>
        </Link>
        <nav className="flex h-full min-w-0 flex-1 gap-1" aria-label="Overlay">
          {running && <TopTab href={`/overlay/${running}`} on={path.startsWith(`/overlay/${running}`)} label="Jogando agora" />}
          <TopTab href="/overlay" on={path === "/overlay"} label="Biblioteca" icon />
        </nav>
        {flash && (
          <p className={cn("hidden max-w-xs truncate px-2 text-sm lg:block", flash.bad ? "text-rose" : "text-blue-ink")} role="status">
            {flash.text}
          </p>
        )}
        {state && (
          <Button variant="quiet" size="icon" aria-label="Fixar conquista na tela" title={`Fixar conquista na tela (${keys.pin})`} onClick={() => desktop()?.pin()}>
            <Pin />
          </Button>
        )}
        <OverlayWindowButtons />
      </header>
      {demo && <p className="shrink-0 bg-blue-deep px-4 py-1.5 text-xs text-blue-ink">Dados de demonstração. Jogos fictícios.</p>}
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      <footer className="hidden h-10 shrink-0 items-center gap-6 border-t border-line px-4 text-xs text-ink-2 md:flex" aria-label="Atalhos">
        {[
          [keys.toggle, "Abrir/fechar overlay"],
          [keys.pin, "Fixar conquista na tela"],
          [keys.step, "Concluir passo"],
        ].map(([k, label]) => (
          <span key={k} className="flex items-center gap-2">
            <kbd className="rounded-sm border border-edge px-1.5 py-0.5 font-sans font-medium text-ink">{k}</kbd> {label}
          </span>
        ))}
      </footer>
    </OverlayFrame>
  );
}

function TopTab({ href, on, label, icon }: { href: string; on: boolean; label: string; icon?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn("flex h-full shrink-0 items-center gap-2 border-b-2 px-3 text-sm", on ? "border-blue font-medium" : "border-transparent text-ink-2 hover:text-ink")}
    >
      {icon && <LayoutGrid className="size-4" aria-hidden="true" />}
      {label}
    </Link>
  );
}

const TABS = [
  { id: "roteiro", label: "Roteiro" },
  { id: "faltam", label: "Faltam" },
];

export function OverlayTabs({ appId, current, done }: { appId: number; current: string; done: boolean }) {
  return (
    <nav className="sticky -top-5 z-10 -mx-5 -mt-5 mb-6 flex gap-1 bar border-b border-line px-4 text-sm" aria-label="Seções do jogo">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={`/overlay/${appId}?aba=${t.id}`}
          aria-current={current === t.id ? "page" : undefined}
          className={cn(
            "-mb-px h-11 content-center border-b-2 px-2",
            current === t.id ? "border-blue font-medium" : "border-transparent text-ink-2 hover:text-ink",
          )}
        >
          {done && t.id === "faltam" ? "Conquistas" : t.label}
        </Link>
      ))}
    </nav>
  );
}
