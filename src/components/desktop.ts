"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/** Ponte exposta pelo programa de PC (desktop/src/preload.cjs). Ausente em navegadores comuns. */
export interface DesktopState {
  /** Jogo da Steam aberto agora, ou null */
  appId: number | null;
  /** Quando o programa viu o jogo abrir (ms) */
  since: number | null;
  /** panel: por cima do jogo, com mouse. card: cartão fixado, os cliques passam para o jogo. place: a pessoa escolhe o lugar do cartão */
  mode: "hidden" | "panel" | "card" | "place";
  /** x e y vêm só em "place": de 0 a 1 do espaço que sobra na tela */
  card?: { size: number; x?: number; y?: number };
  shortcuts: { toggle: string; pin: string; step: string };
}
export interface DesktopUnlock {
  appId: number;
  apiName: string;
  name: string;
  detail: string;
  iconUrl: string | null;
  at: number;
}
export interface DesktopBridge {
  state(): Promise<DesktopState>;
  onState(listener: (s: DesktopState) => void): () => void;
  onStep(listener: () => void): () => void;
  /** O programa viu uma conquista no arquivo local da Steam */
  onUnlock(listener: (u: { appId: number; apiName: string }) => void): () => void;
  /** Conquistas que o servidor confirmou, para o programa avisar as que ainda não avisou */
  unlocks(list: DesktopUnlock[]): void;
  pin(): void;
  placed(chosen: { x: number; y: number; size: number } | null): void;
  hide(): void;
  settings(): void;
  login(): void;
}
declare global {
  interface Window {
    platify?: DesktopBridge;
  }
}

export const desktop = () => (typeof window === "undefined" ? undefined : window.platify);

let current: DesktopState | null = null;
function subscribe(notify: () => void) {
  const bridge = desktop();
  if (!bridge) return () => {};
  const set = (s: DesktopState | null) => {
    current = s;
    notify();
  };
  void bridge.state().then(set);
  return bridge.onState(set);
}

/** null fora do programa de PC. */
export const useDesktop = () => useSyncExternalStore(subscribe, () => current, () => null);

export function useNextStepShortcut(handler: () => void) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => desktop()?.onStep(() => ref.current()), []);
}
