"use client";

import { useEffect, useRef, useState } from "react";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyScene, useScene } from "../art";

/** Com a imagem já pronta, a troca começa junto com o giro. O pouco que espera é para não trocar a cada clique de uma sequência. */
const SOON = 110;
/** Sem ela pronta, só depois que as capas param: abrir uma imagem deste tamanho no meio do giro dá uma travada. */
const LANDED = 560;
/** Com tudo parado, prepara a dos vizinhos, uma por vez. */
const QUIET = [900, 1250];

/** `warm`: pronta na placa de vídeo, invisível. `in`: aparecendo. `on`: é o fundo. */
type Stage = "warm" | "in" | "on";
interface Layer {
  game: Game;
  stage: Stage;
}

function Picture({ game, stage, onReady, onShown }: { game: Game; stage: Stage; onReady: (appId: number) => void; onShown: (appId: number) => void }) {
  const { image, ready } = useScene(game);
  const { appId } = game;
  const tell = useRef(onReady);
  useEffect(() => {
    tell.current = onReady;
  });
  useEffect(() => {
    if (ready) tell.current(appId);
  }, [ready, appId]);
  return (
    <span
      className={cn("absolute inset-0 block will-change-[opacity]", stage === "warm" ? (ready ? "z-[2] opacity-[0.004]" : "opacity-0") : stage === "in" ? "melt-in z-[3]" : "z-[1]")}
      onAnimationEnd={() => onShown(appId)}
    >
      {image || <EmptyScene appId={appId} name={game.name} />}
    </span>
  );
}

/**
 * Imagem de fundo que derrete na seguinte. A antiga fica parada embaixo até a nova terminar de aparecer,
 * e a nova só começa quando já está carregada: o fundo nunca pisca nem escurece no meio.
 */
export function FadingArt({ game, near, className }: { game: Game; near: Game[]; className?: string }) {
  const [layers, setLayers] = useState<Layer[]>([{ game, stage: "warm" }]);
  const ready = useRef(new Set<number>());
  /** O jogo que deve virar o fundo assim que a imagem dele ficar pronta. */
  const wanted = useRef<number | null>(game.appId);
  const neighbours = useRef(near);
  useEffect(() => {
    neighbours.current = near;
  });

  const enter = (appId: number) =>
    setLayers((all) => {
      // Uma de cada vez: se outra ainda está aparecendo, ela termina primeiro.
      if (all.some((l) => l.stage === "in") || all.find((l) => l.game.appId === appId)?.stage !== "warm") return all;
      return all.map((l) => (l.game.appId === appId ? { ...l, stage: "in" } : l));
    });
  const onReady = (appId: number) => {
    ready.current.add(appId);
    if (wanted.current === appId) enter(appId);
  };
  const onShown = (appId: number) => {
    setLayers((all) => {
      const next = all.map((l): Layer => (l.game.appId === appId ? { ...l, stage: "on" } : { ...l, stage: "warm" }));
      const target = next.find((l) => l.game.appId === wanted.current);
      return target?.stage === "warm" && ready.current.has(target.game.appId) ? next.map((l) => (l === target ? { ...l, stage: "in" } : l)) : next;
    });
  };

  useEffect(() => {
    const { appId } = game;
    wanted.current = null;
    const swap = setTimeout(() => {
      wanted.current = appId;
      setLayers((all) => (all.some((l) => l.game.appId === appId) ? all : [...all, { game, stage: "warm" }]));
      if (ready.current.has(appId)) enter(appId);
    }, ready.current.size === 0 ? 0 : ready.current.has(appId) ? SOON : LANDED);
    const warm = QUIET.map((wait, i) =>
      setTimeout(() => {
        const side = neighbours.current[i];
        if (!side) return;
        setLayers((all) => {
          // Ficam só o fundo, os vizinhos de agora e quem está aparecendo.
          const keep = new Set([appId, ...neighbours.current.map((g) => g.appId)]);
          const kept = all.filter((l) => l.stage !== "warm" || keep.has(l.game.appId));
          for (const g of ready.current) if (!kept.some((l) => l.game.appId === g)) ready.current.delete(g);
          return kept.some((l) => l.game.appId === side.appId) ? kept : [...kept, { game: side, stage: "warm" }];
        });
      }, wait),
    );
    return () => [swap, ...warm].forEach(clearTimeout);
  }, [game]);

  return (
    <span className={cn("absolute inset-0 block overflow-hidden", className)} aria-hidden="true">
      {layers.map((l) => (
        <Picture key={l.game.appId} game={l.game} stage={l.stage} onReady={onReady} onShown={onShown} />
      ))}
    </span>
  );
}
