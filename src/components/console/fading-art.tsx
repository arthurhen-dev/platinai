"use client";

import { useEffect, useRef, useState } from "react";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyScene, preloadScene, useScene } from "../art";

interface Layer {
  id: number;
  game: Game;
  shown: boolean;
}

/** Uma troca sozinha começa quase na hora. */
const SETTLE = 40;
/** Trocas seguidas, em menos de `RUSH`, esperam a pessoa parar: abrir uma imagem 4K por clique trava o giro das capas. */
const RUSH = 420;
const WAIT = 240;

function Picture({ game, shown, onReady, onShown }: { game: Game; shown: boolean; onReady: () => void; onShown: () => void }) {
  const { image, ready } = useScene(game);
  const go = useRef(onReady);
  useEffect(() => {
    go.current = onReady;
  });
  useEffect(() => {
    if (ready) go.current();
  }, [ready]);
  return (
    <span className={cn("absolute inset-0 block", shown ? "melt-in" : "opacity-0")} onAnimationEnd={onShown}>
      {image || <EmptyScene appId={game.appId} name={game.name} />}
    </span>
  );
}

/**
 * Imagem de fundo que derrete na seguinte. A antiga fica parada embaixo até a nova terminar de aparecer,
 * e a nova só começa quando já está carregada: o fundo nunca pisca nem escurece no meio.
 */
export function FadingArt({ game, near, className }: { game: Game; near: Game[]; className?: string }) {
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, game, shown: false }]);
  const next = useRef(1);
  const changed = useRef(0);

  useEffect(() => {
    const now = performance.now();
    const rushing = now - changed.current < RUSH;
    changed.current = now;
    const timer = setTimeout(() => {
      const id = next.current++;
      // Quem ainda não tinha aparecido foi ultrapassado: sai sem nunca aparecer.
      setLayers((all) => (all.at(-1)!.game.appId === game.appId ? all : [...all.filter((l) => l.shown), { id, game, shown: false }]));
    }, rushing ? WAIT : SETTLE);
    return () => clearTimeout(timer);
  }, [game]);

  // Adianta as imagens dos vizinhos, para a troca começar na hora.
  const ahead = useRef(near);
  const key = near.map((g) => g.appId).join();
  useEffect(() => {
    ahead.current = near;
  });
  useEffect(() => {
    const timer = setTimeout(() => ahead.current.forEach(preloadScene), 500);
    return () => clearTimeout(timer);
  }, [key]);

  const show = (id: number) => setLayers((all) => all.map((l) => (l.id === id ? { ...l, shown: true } : l)));
  const settle = (id: number) => setLayers((all) => all.slice(Math.max(0, all.findIndex((l) => l.id === id))));
  return (
    <span className={cn("absolute inset-0 block overflow-hidden", className)} aria-hidden="true">
      {layers.map((l) => (
        <Picture key={l.id} game={l.game} shown={l.shown} onReady={() => show(l.id)} onShown={() => settle(l.id)} />
      ))}
    </span>
  );
}
