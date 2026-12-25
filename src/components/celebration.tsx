"use client";

import Link from "next/link";
import { useState } from "react";
import { markCelebrated } from "@/app/actions";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GameCover } from "./art";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

/** A barra azul termina, troca de cor e solta fragmentos uma única vez. */
function CelebrationDialog({ game, open, onClose, overlay }: { game: Game; open: boolean; onClose: () => void; overlay?: boolean }) {
  const flecks = Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * Math.PI * 2;
    const reach = 90 + ((i * 37) % 60);
    return { dx: Math.cos(angle) * reach * 1.5, dy: Math.sin(angle) * reach, r: (i * 67) % 360, delay: 0.75 + (i % 5) * 0.03 };
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="overflow-hidden text-center">
        <div className="relative mx-auto mt-4 w-36">
          <span className="flecks pointer-events-none absolute left-1/2 top-1/2" aria-hidden="true">
            {flecks.map((f, i) => (
              <span
                key={i}
                className={cn("absolute h-1 w-2.5", i % 2 ? "bg-blue" : "plate")}
                style={{ "--dx": `${f.dx}px`, "--dy": `${f.dy}px`, "--r": `${f.r}deg`, opacity: 0, animation: `fleck 1.1s var(--ease-out) ${f.delay}s both` } as React.CSSProperties}
              />
            ))}
          </span>
          <span className="metal relative block rounded-md p-1">
            <GameCover game={game} large />
          </span>
        </div>
        <DialogTitle className="display mt-6 text-2xl">100% em {game.name}</DialogTitle>
        <DialogDescription className="nums mt-1 text-ink-2">Todas as {game.total} conquistas desbloqueadas.</DialogDescription>
        <div className="relative mx-auto mt-6 h-2 w-full max-w-72 overflow-hidden bg-line">
          <span className="absolute inset-0 origin-left bg-blue" style={{ animation: "fill-up .7s var(--ease-out) both" }} />
          <span className="plate absolute inset-0" style={{ animation: "to-plate .4s ease-out .7s both" }} />
        </div>
        <div className="mt-6 flex justify-center gap-2">
          <Button asChild variant="primary">
            {/* No overlay, abre na janela do app e não por cima do jogo. */}
            <Link href="/concluidos" target={overlay ? "_blank" : undefined} onClick={onClose}>
              Ver meus platinados
            </Link>
          </Button>
          <Button onClick={onClose}>{overlay ? "Fechar" : "Continuar"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Celebration({ game, overlay }: { game: Game; overlay?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <CelebrationDialog
      game={game}
      open={open}
      overlay={overlay}
      onClose={() => {
        setOpen(false);
        void markCelebrated(game.appId);
      }}
    />
  );
}

export function ReplayCelebration({ game }: { game: Game }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Rever a celebração</Button>
      {open && <CelebrationDialog game={game} open onClose={() => setOpen(false)} />}
    </>
  );
}
