"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Update } from "./desktop-app";

const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.1, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true" {...line}>
    {children}
  </svg>
);

function WindowButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    // O alvo vai até o canto da tela; o que acende é só o círculo.
    <button type="button" tabIndex={-1} aria-label={label} title={label} onClick={onClick} className="group/b grid h-full w-10 place-items-center outline-none last:w-11 [-webkit-app-region:no-drag]">
      <span className={cn("grid size-7 place-items-center rounded-full transition-colors duration-150", danger ? "group-hover/b:bg-[#e5484d] group-hover/b:text-white" : "group-hover/b:bg-ink/14")}>{children}</span>
    </button>
  );
}

/**
 * O topo da janela do programa de PC: transparente, com a imagem do jogo por baixo. Arrasta a janela e tem os três botões.
 * Quando há versão nova, a faixa vira o aviso. Ele não fecha: some só depois de atualizar.
 */
export function WindowBar() {
  const [state, setState] = useState({ maximized: false, fullscreen: false });
  const [update, setUpdate] = useState<Update | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const app = window.platifyApp;
    if (!app?.windowState) return;
    void app.windowState().then((s) => s && setState(s));
    void app.update().then((u) => u && setUpdate(u));
    const stop = [
      app.onWindow(setState),
      app.onUpdate((u) => {
        setUpdate(u);
        // Baixada de novo: o erro de antes não vale mais.
        if (u?.percent === null) setError("");
      }),
    ];
    return () => stop.forEach((f) => f());
  }, []);
  useEffect(() => {
    const { dataset } = document.documentElement;
    if (state.fullscreen) dataset.cheia = "";
    else delete dataset.cheia;
    if (update) dataset.aviso = "";
    else delete dataset.aviso;
  }, [state.fullscreen, update]);

  const install = async () => {
    setBusy(true);
    setError("");
    const result = await window.platifyApp?.install().catch(() => null);
    if (result && !result.error && !result.waiting) return; // o programa fecha sozinho
    setBusy(false);
    if (!result?.waiting) setError(result?.error ?? "Não foi possível atualizar. Tente novamente.");
  };
  const waiting = update?.asked && update.percent !== null;

  return (
    <>
      <div className={cn("window-bar fixed inset-x-0 top-0 z-[70] flex items-stretch justify-end [-webkit-app-region:drag]", update && "bg-[linear-gradient(90deg,#4a2f8f,#7a55d6_50%,#4a2f8f)] text-white")}>
        {update && (
          <div role="status" className="absolute inset-0 flex items-center justify-center gap-4 text-sm max-sm:justify-between max-sm:pl-4 max-sm:pr-[8.5rem] sm:px-36">
            <span className="min-w-0 truncate font-medium" title={error || undefined}>
              {error || (waiting && update.failed && "Download interrompido. Uma nova tentativa será feita em instantes.") || (
                <>
                  <span className="max-sm:hidden">{`A versão ${update.version} do Platin.ai está disponível.`}</span>
                  <span className="sm:hidden">Versão {update.version}</span>
                </>
              )}
            </span>
            <button
              type="button"
              disabled={busy || waiting}
              onClick={install}
              className="nums h-8 shrink-0 rounded-full bg-white px-4 text-xs font-semibold text-[#3a2275] transition-[scale,background-color] duration-150 hover:bg-[#efe8ff] active:scale-[0.97] disabled:opacity-70 [-webkit-app-region:no-drag]"
            >
              {waiting ? `Baixando ${update.percent}%` : busy || (update.asked && update.percent === null) ? "Atualizando" : "Atualizar agora"}
            </button>
          </div>
        )}
        {!state.fullscreen && (
          <div className="relative flex">
            <WindowButton label="Minimizar" onClick={() => window.platifyApp?.minimize()}>
              <Icon>
                <path d="M2 6h8" />
              </Icon>
            </WindowButton>
            <WindowButton label={state.maximized ? "Restaurar" : "Maximizar"} onClick={() => window.platifyApp?.maximize()}>
              <Icon>{state.maximized ? <path d="M4 3.6V3.3A1.3 1.3 0 0 1 5.3 2h3.4A1.3 1.3 0 0 1 10 3.3v3.4A1.3 1.3 0 0 1 8.7 8h-.3M3.3 4h3.4A1.3 1.3 0 0 1 8 5.3v3.4A1.3 1.3 0 0 1 6.7 10H3.3A1.3 1.3 0 0 1 2 8.7V5.3A1.3 1.3 0 0 1 3.3 4Z" /> : <rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1.6" />}</Icon>
            </WindowButton>
            <WindowButton label="Fechar" danger onClick={() => window.platifyApp?.close()}>
              <Icon>
                <path d="m2.5 2.5 7 7M9.5 2.5l-7 7" />
              </Icon>
            </WindowButton>
          </div>
        )}
      </div>
      <ScrollThumb />
    </>
  );
}

/** Barra de rolagem por cima do conteúdo: não rouba uma faixa da lateral, e a imagem vai de ponta a ponta. */
function ScrollThumb() {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);
  const measure = useCallback(() => {
    const page = document.documentElement;
    const room = track.current?.clientHeight ?? 0;
    const size = Math.max(40, (page.clientHeight / page.scrollHeight) * room);
    const travel = page.scrollHeight - page.clientHeight;
    if (thumb.current) {
      thumb.current.style.height = `${size}px`;
      thumb.current.style.translate = `0 ${travel > 0 ? (page.scrollTop / travel) * (room - size) : 0}px`;
    }
    track.current?.toggleAttribute("hidden", travel < 2);
  }, []);
  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      measure();
      setShown(true);
      clearTimeout(timer);
      timer = window.setTimeout(() => setShown(false), 900);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    observer.observe(document.documentElement);
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      removeEventListener("scroll", onScroll);
    };
  }, [measure]);
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = track.current!;
    const page = document.documentElement;
    const size = thumb.current!.offsetHeight;
    const grab = e.target === thumb.current ? e.clientY - thumb.current!.getBoundingClientRect().top : size / 2;
    const to = (y: number) => scrollTo({ top: ((y - box.getBoundingClientRect().top - grab) / (box.clientHeight - size)) * (page.scrollHeight - page.clientHeight), behavior: "instant" });
    box.setPointerCapture(e.pointerId);
    to(e.clientY);
    const move = (m: PointerEvent) => to(m.clientY);
    const up = () => {
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerup", up);
      box.removeEventListener("pointercancel", up);
    };
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);
  };
  return (
    <div ref={track} hidden aria-hidden="true" onPointerDown={drag} className="group/s fixed bottom-1 right-0 top-[calc(var(--top)+var(--barra,0px)+0.25rem)] z-40 w-3 [[hidden]]:hidden">
      <span ref={thumb} className={cn("absolute right-[3px] top-0 w-1.5 rounded-full bg-ink/45 transition-[opacity,width,background-color] duration-300 group-hover/s:w-2 group-hover/s:opacity-100 group-active/s:bg-ink/70", shown ? "opacity-100" : "opacity-0")} />
    </div>
  );
}
