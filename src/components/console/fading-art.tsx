"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyScene, useScene } from "../art";
import { still } from "./scroll";

/** A troca dura o mesmo que o giro das capas e arranca com ele. */
const FADE = 420;
/** A nítida entrando no lugar da pequena, do mesmo jogo. */
const SHARPEN = 260;
/** Passando muito rápido, nem todo jogo do caminho ganha a própria troca: seriam imagens demais por cima uma da outra. */
const APART = 90;
/** Só depois que as capas param é que a nítida abre: no meio do giro ela daria uma travada. */
const LANDED = 460;
/** Com tudo parado, prepara a nítida dos vizinhos, uma por vez. */
const QUIET = [800, 1100];
/** Quando buscar as pequenas: primeiro as mais perto do jogo atual, depois o resto da fila. */
const REACH = [
  [250, 4],
  [1600, Infinity],
] as const;

type Kind = "light" | "full";
type Key = `${number}:${Kind}`;
const keyOf = (appId: number, kind: Kind): Key => `${appId}:${kind}`;

function Picture({ game, kind, onReady, hold }: { game: Game; kind: Kind; onReady: (key: Key) => void; hold: (key: Key, el: HTMLElement | null) => void }) {
  const { image, ready } = useScene(game, kind === "light");
  const key = keyOf(game.appId, kind);
  useEffect(() => {
    if (ready) onReady(key);
  }, [ready, key, onReady]);
  return (
    // Quem decide a opacidade e a ordem é o useStack: aqui é só o estado de quem ainda não entrou.
    <span ref={useCallback((el: HTMLElement | null) => hold(key, el), [key, hold])} className={cn("absolute inset-0 block opacity-0", kind === "full" && "will-change-[opacity]")}>
      {image || <EmptyScene appId={game.appId} name={game.name} />}
    </span>
  );
}

interface Entry {
  key: Key;
  el: HTMLElement;
  /** Está saindo: revela a que está embaixo */
  leaving: boolean;
  fade: Animation | null;
}

/**
 * A pilha de imagens do fundo. A nova aparece por cima da anterior, mesmo que ela ainda não tenha terminado de aparecer:
 * assim o fundo acompanha cada jogo, sem fila e sem escurecer no meio. Voltar ao jogo de antes só tira a de cima.
 * Mexe direto nos elementos: um passo no carrossel não redesenha nada pelo React.
 */
function useStack() {
  const stack = useRef<Entry[]>([]);
  const order = useRef(1);

  const rest = useCallback((entry: Entry) => {
    entry.fade?.cancel();
    // A nítida fica pronta na placa de vídeo, quase invisível, para a próxima troca não precisar abrir nada.
    const full = entry.key.endsWith("full");
    entry.el.style.opacity = full ? "0.004" : "0";
    entry.el.style.zIndex = full ? "9999" : "0";
  }, []);

  const fadeTo = useCallback(
    (entry: Entry, to: 0 | 1, duration: number) => {
      const from = Number(getComputedStyle(entry.el).opacity);
      const old = entry.fade;
      entry.leaving = to === 0;
      entry.el.style.opacity = String(to);
      const done = () => {
        const all = stack.current;
        const at = all.indexOf(entry);
        if (at < 0) return;
        // Terminou de aparecer: as de baixo não se veem mais. Terminou de sair: só ela vai embora.
        const gone = to === 1 ? all.slice(0, at) : [entry];
        stack.current = all.filter((e) => !gone.includes(e));
        gone.forEach(rest);
      };
      if (still()) {
        old?.cancel();
        entry.fade = null;
        return done();
      }
      const fade = entry.el.animate({ opacity: [from, to] }, { duration, easing: "cubic-bezier(0.25, 0.6, 0.3, 1)" });
      entry.fade = fade;
      old?.cancel();
      fade.onfinish = () => {
        if (entry.fade !== fade) return;
        entry.fade = null;
        done();
      };
    },
    [rest],
  );

  const show = useCallback(
    (key: Key, el: HTMLElement, duration: number) => {
      const all = stack.current;
      const at = all.findIndex((e) => e.key === key);
      if (at < 0) {
        const entry: Entry = { key, el, leaving: false, fade: null };
        el.style.zIndex = String(++order.current);
        // Ela pode estar "pronta e quase invisível": a troca parte do zero.
        el.style.opacity = "0";
        stack.current = [...all, entry];
        return fadeTo(entry, 1, duration);
      }
      if (all[at].leaving) fadeTo(all[at], 1, duration);
      for (const above of all.slice(at + 1)) if (!above.leaving) fadeTo(above, 0, duration);
    },
    [fadeTo],
  );

  const uses = useCallback((appId: number) => stack.current.some((e) => e.key.startsWith(`${appId}:`)), []);
  const drop = useCallback((key: Key) => {
    stack.current = stack.current.filter((e) => e.key !== key);
  }, []);
  return { show, uses, drop };
}

/**
 * Fundo do Início: muda junto com a capa, no mesmo instante e no mesmo tempo.
 * Cada jogo da fila tem uma versão pequena da imagem, já carregada, que entra na hora. Quando a pessoa para, a nítida toma o lugar.
 * `sharp={false}`: o fundo é embaçado de propósito e a pequena basta.
 */
export function FadingArt({ game, games, sharp = true, className }: { game: Game; games: Game[]; sharp?: boolean; className?: string }) {
  const { appId } = game;
  const at = games.findIndex((g) => g.appId === appId);
  /** Distância na fila, dando a volta. */
  const far = useCallback((i: number) => Math.min(Math.abs(i - at), games.length - Math.abs(i - at)), [at, games.length]);
  const [reach, setReach] = useState(0);
  /** Pequenas já pedidas: uma vez na tela, ficam. */
  const [asked, setAsked] = useState<ReadonlySet<number>>(() => new Set([appId]));
  const [fulls, setFulls] = useState<ReadonlySet<number>>(() => new Set(sharp ? [appId] : []));

  const els = useRef(new Map<Key, HTMLElement>());
  const ready = useRef(new Set<Key>());
  const now = useRef(appId);
  const { show, uses, drop } = useStack();
  const last = useRef(-Infinity);
  const later = useRef(0);

  /** Põe na tela a melhor imagem que já existe do jogo atual. */
  const update = useCallback(() => {
    const id = now.current;
    const full = keyOf(id, "full");
    const light = keyOf(id, "light");
    const pick = ready.current.has(full) ? full : ready.current.has(light) ? light : null;
    const el = pick && els.current.get(pick);
    if (el) show(pick, el, pick === full && uses(id) ? SHARPEN : FADE);
  }, [show, uses]);

  const hold = useCallback(
    (key: Key, el: HTMLElement | null) => {
      if (el) els.current.set(key, el);
      else {
        els.current.delete(key);
        ready.current.delete(key);
        drop(key);
      }
    },
    [drop],
  );
  const onReady = useCallback(
    (key: Key) => {
      const el = els.current.get(key);
      if (!el) return;
      if (key.endsWith("light")) {
        ready.current.add(key);
        if (key === keyOf(now.current, "light")) update();
        return;
      }
      // Dois quadros para a placa de vídeo receber a imagem antes de ela começar a aparecer.
      el.style.opacity = "0.004";
      el.style.zIndex = "9999";
      setTimeout(() => {
        if (els.current.get(key) !== el) return;
        ready.current.add(key);
        if (key === keyOf(now.current, "full")) update();
      }, 60);
    },
    [update],
  );

  // Antes de a tela ser pintada: o fundo começa a mudar no mesmo quadro em que as capas começam a girar.
  useLayoutEffect(() => {
    now.current = appId;
    clearTimeout(later.current);
    const wait = last.current + APART - performance.now();
    const go = () => {
      last.current = performance.now();
      update();
    };
    if (wait > 0) later.current = window.setTimeout(go, wait);
    else go();
    return () => clearTimeout(later.current);
  }, [appId, update]);

  useEffect(() => {
    const timers = REACH.map(([ms, n]) => setTimeout(() => setReach(n), ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  const wanted = games.filter((g, i) => far(i) <= reach || asked.has(g.appId));
  const missing = wanted.some((g) => !asked.has(g.appId));
  if (missing) setAsked(new Set([...asked, ...wanted.map((g) => g.appId)]));

  useEffect(() => {
    if (!sharp) return;
    const near = [0, 1, -1].map((d) => games[(at + d + games.length) % games.length]?.appId).filter((id) => id !== undefined);
    // Saem da memória as nítidas que não são mais do jogo, dos vizinhos nem estão na tela.
    const add = (id: number) => setFulls((all) => (all.has(id) && [...all].every((f) => near.includes(f)) ? all : new Set([...[...all].filter((f) => near.includes(f) || uses(f)), id])));
    const timers = [setTimeout(() => add(near[0]), LANDED), ...near.slice(1).map((id, i) => setTimeout(() => add(id), LANDED + QUIET[i]))];
    return () => timers.forEach(clearTimeout);
  }, [at, games, sharp, uses]);

  return (
    <span className={cn("absolute inset-0 isolate block overflow-hidden", className)} aria-hidden="true">
      {/* Um grupo só delas: a ordem das imagens cresce a cada troca e não pode passar por cima do véu que deixa o texto legível. */}
      <span className="absolute inset-0 isolate block">
        {games.map((g) => asked.has(g.appId) && <Picture key={keyOf(g.appId, "light")} game={g} kind="light" onReady={onReady} hold={hold} />)}
        {games.map((g) => fulls.has(g.appId) && <Picture key={keyOf(g.appId, "full")} game={g} kind="full" onReady={onReady} hold={hold} />)}
      </span>
    </span>
  );
}
