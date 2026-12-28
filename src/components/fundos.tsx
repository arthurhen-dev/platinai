"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { type Screen, SCREEN_COOKIE, screenFor } from "@/lib/cena";
import { remember } from "./theme-picker";

/** Largura das imagens de fundo guardadas neste PC. Vazio fora do programa: lá elas vêm da internet. */
const Context = createContext<Screen | null>(null);
export const useSaved = () => useContext(Context);

/** Só começa depois que a tela abriu, e um lote por vez. */
const START = 4000;
const BETWEEN = 400;
const PAUSE = 60_000;

/**
 * Descobre o tamanho da tela e pede ao programa para guardar os fundos da biblioteca, aos poucos.
 * `mark` muda quando chegam jogos ou artes novas, e a fila recomeça. Com um jogo aberto ou uma versão nova baixando, ela espera.
 */
export function SavedScenes({ inside, initial, mark, children }: { /** A página está na janela do programa */ inside: boolean; initial: Screen | null; mark: string; children: React.ReactNode }) {
  const [screen, setScreen] = useState(initial);
  useEffect(() => {
    if (!inside) return;
    const measure = () => {
      const now = screenFor(Math.max(window.screen.width, window.screen.height) * devicePixelRatio);
      // Com dois monitores vale o maior: trocar a cada mudança de tela baixaria tudo de novo.
      setScreen((before) => (before !== null && before >= now ? before : now));
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [inside]);
  useEffect(() => {
    if (!inside || screen === null) return;
    remember(SCREEN_COOKIE, String(screen));
    let timer = 0;
    let here = true;
    const next = (ms: number) => {
      if (here) timer = window.setTimeout(work, ms);
    };
    const work = async () => {
      const coming = await window.platifyApp?.update().catch(() => null);
      if (coming && coming.percent !== null) return next(PAUSE / 6);
      const r = (await fetch(`/api/fundo?tela=${screen}`, { method: "POST" }).then((a) => (a.ok ? a.json() : null), () => null)) as { left: number; wait: boolean } | null;
      if (!r || r.wait) return next(PAUSE);
      if (r.left > 0) next(BETWEEN);
    };
    next(START);
    return () => {
      here = false;
      clearTimeout(timer);
    };
  }, [inside, screen, mark]);
  return <Context.Provider value={inside ? screen : null}>{children}</Context.Provider>;
}
