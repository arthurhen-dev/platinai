"use client";

import { ChartNoAxesColumn, CircleUserRound, LogOut, Maximize, Minimize, RefreshCw, Settings } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu as M } from "radix-ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { Avatar } from "../avatar";
import { Beta } from "../beta";
import { BackButton } from "../back-button";
import { Mark } from "../logo";
import { leave, type Me, TABS, useActive } from "../nav";
import type { WindowState } from "../desktop-app";
import { useSync } from "../sync";
import { Glass } from "./glass";

export function Clock({ className }: { className?: string }) {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const show = () => setNow(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
    show();
    const timer = setInterval(show, 5000);
    return () => clearInterval(timer);
  }, []);
  return <time className={cn("nums min-w-14 text-right text-lg font-semibold", className)}>{now}</time>;
}

/** No programa quem fica em tela cheia é a janela, e só ele sabe disso. No navegador, é a página. */
let windowFull = false;
const onFull = (notify: () => void) => {
  const app = window.platifyApp;
  const keep = (state: WindowState | null) => {
    if (state) windowFull = state.fullscreen;
    notify();
  };
  document.addEventListener("fullscreenchange", notify);
  void app?.windowState().then(keep);
  const stop = app?.onWindow(keep);
  return () => {
    document.removeEventListener("fullscreenchange", notify);
    stop?.();
  };
};
const isFull = () => windowFull || Boolean(document.fullscreenElement);

/** A foto abre o resto do app: o que não é do dia a dia não ocupa a barra. */
export function ProfileMenu({ me, className }: { me: Me; className?: string }) {
  const router = useRouter();
  const { running, start } = useSync();
  const full = useSyncExternalStore(onFull, isFull, () => false);
  const item = "flex h-11 cursor-pointer items-center gap-3 rounded-md px-3 outline-none data-highlighted:bg-raise";
  return (
    <M.Root modal={false}>
      <M.Trigger data-perfil aria-label={`Perfil de ${me.name}`} className={cn("rounded-full transition-[scale] duration-200 hover:scale-105 active:scale-95", className)}>
        <Avatar name={me.name} url={me.avatarUrl} className="size-10 ring-1 ring-edge" />
      </M.Trigger>
      <M.Portal>
        <M.Content align="end" sideOffset={10} collisionPadding={16} className="menu-in z-50 w-64 rounded-lg border border-edge bg-pop p-1.5 shadow-[0_24px_60px_-16px_rgb(0_0_0/0.6)]">
          <M.Label className="px-3 pb-2 pt-1.5">
            <span className="block truncate font-semibold">{me.name}</span>
            <span className="nums block text-sm text-ink-2">{me.detail}</span>
          </M.Label>
          <M.Separator className="mx-3 mb-2 h-px bg-line" />
          <M.Item className={item} onSelect={() => router.push("/perfil")}>
            <CircleUserRound className="size-5 text-ink-2" /> Perfil
            <Beta className="ml-auto" />
          </M.Item>
          <M.Item className={item} onSelect={() => router.push("/estatisticas")}>
            <ChartNoAxesColumn className="size-5 text-ink-2" /> Estatísticas
          </M.Item>
          <M.Item className={item} onSelect={() => router.push("/configuracoes")}>
            <Settings className="size-5 text-ink-2" /> Ajustes
          </M.Item>
          <M.Item className={item} disabled={running} onSelect={() => start()}>
            <RefreshCw className={cn("size-5 text-ink-2", running && "animate-spin")} /> {running ? "Atualizando" : "Atualizar jogos"}
          </M.Item>
          <M.Item
            className={cn(item, "max-lg:hidden")}
            onSelect={() => (window.platifyApp ? window.platifyApp.fullscreen() : void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}))}
          >
            {full ? <Minimize className="size-5 text-ink-2" /> : <Maximize className="size-5 text-ink-2" />} {full ? "Sair da tela cheia" : "Tela cheia"}
            <kbd className="ml-auto font-sans text-xs text-ink-3">{window.platifyApp?.mac ? "⌃⌘F" : "F11"}</kbd>
          </M.Item>
          {!me.local && (
            <>
              <M.Separator className="mx-3 my-1.5 h-px bg-line" />
              <M.Item className={item} onSelect={() => void leave()}>
                <LogOut className="size-5 text-ink-2" /> Sair
              </M.Item>
            </>
          )}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}

export function TopBar({ me, className }: { me: Me; className?: string }) {
  return (
    <header data-fixed className={cn("pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-4 pt-[calc(1rem+env(safe-area-inset-top)+var(--top))] sm:px-8 lg:px-10 lg:pt-[calc(var(--head)+var(--top))]", className)}>
      <span className="veil-top" aria-hidden="true" />
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Link href="/painel" aria-label="Platin.ai, início" className="pointer-events-auto -ml-1.5 grid size-10 shrink-0 place-items-center rounded-full">
          <Mark className="size-7" />
        </Link>
        <BackButton />
      </div>
      <div className="pointer-events-auto flex items-center gap-4">
        <Clock className="max-sm:hidden" />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}

/** Barra de abas em vidro líquido. A lente clara desliza até a aba aberta. */
export function Dock({ className, hint }: { className?: string; hint?: React.ReactNode }) {
  const active = useActive();
  const at = TABS.findIndex(active);
  return (
    <nav data-fixed aria-label="Principal" className={cn("pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:pb-7", className)}>
      <span className="veil-bottom" aria-hidden="true" />
      <Glass className="pointer-events-auto relative w-full max-w-[25rem] p-1.5 sm:w-auto sm:max-w-none">
        <ul className="relative grid grid-cols-5">
          {at >= 0 && <li aria-hidden="true" className="glass-pill absolute inset-y-0 left-0 w-1/5" style={{ transform: `translateX(${at * 100}%)` }} />}
          {TABS.map((item) => {
            const on = active(item);
            return (
              <li key={item.href} className="relative">
                <Link
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className={cn("flex h-14 flex-col items-center justify-center gap-1 rounded-full text-xs transition-[scale] duration-200 active:scale-95 sm:w-28", on ? "font-semibold" : "font-medium text-ink/85 hover:text-ink")}
                >
                  <item.icon className="size-[1.375rem]" strokeWidth={on ? 2.4 : 2} aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </Glass>
      {hint}
    </nav>
  );
}
