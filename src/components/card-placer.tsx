"use client";

import { useEffect, useRef, useState } from "react";
import type { Focus } from "@/lib/focus";
import { cn } from "@/lib/utils";
import { desktop, type DesktopState } from "./desktop";
import { CARD, SizedCard } from "./focus-card";
import { Button } from "./ui/button";

const MIN = 0.6;
const MAX = 1.8;
/** Distância da borda e do meio da tela em que o cartão gruda. */
const MARGIN = 16;
const PULL = 10;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const SAMPLE: Focus = {
  game: { appId: 0, name: "Nome do jogo", unlocked: 12, total: 40 },
  achievement: { apiName: "exemplo", name: "Nome da conquista", description: null, iconUrl: null, iconGrayUrl: null, missable: false },
  chosen: true,
  step: { body: "Instruções para desbloquear a conquista.", index: 0, total: 3 },
  finished: false,
};

/** A conquista fixada solta na tela: arrastar muda o lugar, puxar o canto muda o tamanho. */
export function CardPlacer({ state, focus }: { state: DesktopState; focus: Focus | null | undefined }) {
  const [size, setSize] = useState(state.card?.size ?? 1);
  const room = (s = size) => ({ x: Math.max(0, innerWidth - CARD.width * s), y: Math.max(0, innerHeight - CARD.height * s) });
  const [at, setAt] = useState(() => ({ x: (state.card?.x ?? 1) * room().x, y: (state.card?.y ?? 0) * room().y }));
  const [guide, setGuide] = useState({ x: false, y: false });
  const drag = useRef<{ kind: "move" | "size"; x: number; y: number; at: typeof at; size: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);

  const width = CARD.width * size;
  const height = CARD.height * size;
  const place = (x: number, y: number, pull = true) => {
    const free = room();
    const stick = (v: number, end: number) => {
      const stops = [MARGIN, end / 2, end - MARGIN];
      const near = pull ? stops.find((s) => Math.abs(s - v) < PULL) : undefined;
      return { v: clamp(near ?? v, 0, end), middle: near !== undefined && near === end / 2 };
    };
    const [h, w] = [stick(x, free.x), stick(y, free.y)];
    setAt({ x: h.v, y: w.v });
    setGuide({ x: h.middle, y: w.middle });
  };
  /** Cresce para onde há espaço: o canto mais perto da borda da tela fica parado. */
  const resize = (to: number) => {
    const next = clamp(Math.round(to * 20) / 20, MIN, MAX);
    const [old, free] = [room(), room(next)];
    setAt({ x: old.x ? (at.x / old.x) * free.x : 0, y: old.y ? (at.y / old.y) * free.y : 0 });
    setSize(next);
  };
  const save = () => {
    const free = room();
    desktop()?.placed({ x: free.x ? at.x / free.x : 0, y: free.y ? at.y / free.y : 0, size });
  };
  const cancel = () => desktop()?.placed(null);

  const start = (kind: "move" | "size", e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind, x: e.clientX, y: e.clientY, at, size };
  };
  const right = at.x > room().x / 2;
  const bottom = at.y > room().y / 2;
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (d.kind === "move") return place(d.at.x + dx, d.at.y + dy);
    resize(d.size + ((right ? -dx : dx) / CARD.width + (bottom ? -dy : dy) / CARD.height) / 2);
  };
  const end = () => {
    drag.current = null;
    setGuide({ x: false, y: false });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return cancel();
    if (e.target !== box.current) return;
    const step = e.shiftKey ? 40 : 8;
    const way = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (way) place(at.x + way[0], at.y + way[1], false);
    else if (e.key === "+" || e.key === "=") resize(size + 0.05);
    else if (e.key === "-") resize(size - 0.05);
    else if (e.key === "Enter") save();
    else return;
    e.preventDefault();
  };

  return (
    <div className="fixed inset-0 bg-black/55" onKeyDown={onKey}>
      {guide.x && <span className="absolute inset-y-0 left-1/2 w-px bg-blue-ink" aria-hidden="true" />}
      {guide.y && <span className="absolute inset-x-0 top-1/2 h-px bg-blue-ink" aria-hidden="true" />}
      <div
        ref={box}
        tabIndex={0}
        role="group"
        aria-label="Conquista fixada. Use as setas para mover e + ou - para mudar o tamanho."
        onPointerDown={(e) => start("move", e)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        className="absolute cursor-move touch-none rounded-lg outline-2 outline-offset-4 outline-blue-ink"
        style={{ left: at.x, top: at.y, width, height }}
      >
        <SizedCard size={size} focus={focus ?? SAMPLE} flash={null} running={focus?.game.appId ?? 1} shortcuts={state.shortcuts} />
        <span
          onPointerDown={(e) => start("size", e)}
          onPointerMove={move}
          onPointerUp={end}
          className={cn(
            "absolute grid size-10 touch-none place-items-center",
            bottom ? "-top-5" : "-bottom-5",
            right ? "-left-5" : "-right-5",
            right === bottom ? "cursor-nwse-resize" : "cursor-nesw-resize",
          )}
          aria-hidden="true"
        >
          <span className="size-4 rounded-full border-2 border-bg bg-blue-ink" />
        </span>
      </div>
      {/* A barra fica na metade da tela em que o cartão não está. */}
      <div className={cn("absolute left-1/2 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 rounded-lg border border-edge bg-pop p-5", at.y + height / 2 > innerHeight / 2 ? "top-10" : "bottom-10")}>
        <h1 className="display text-xl">Conquista fixada</h1>
        <p className="mt-1 text-sm text-ink-2">Arraste para mover e puxe o canto para redimensionar</p>
        <label className="mt-4 block">
          <span className="nums flex justify-between text-sm">
            Tamanho <span>{Math.round(size * 100)}%</span>
          </span>
          <input type="range" min={MIN} max={MAX} step={0.05} value={size} onChange={(e) => resize(Number(e.target.value))} className="mt-2 w-full accent-blue" />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={cancel}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            Salvar
          </Button>
        </div>
      </div>
    </div>
  );
}
