"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { hours } from "@/lib/format";
import { gameHref } from "@/lib/links";
import { percent } from "@/lib/progress";
import type { Game } from "@/lib/types";
import { WideCover } from "../art";
import { useNowPlaying } from "../now-playing";
import { PlayButton } from "../play-button";
import { ProgressBar } from "../progress-bar";
import { Button } from "../ui/button";

/** Jogo aberto agora ou, sem nenhum, o último jogado. */
export function DeskNow({ last, inside }: { last: Game | null; inside: boolean }) {
  const live = useNowPlaying();
  const router = useRouter();
  // Saiu uma conquista com a tela aberta: atualiza o resto da página.
  const seen = useRef<string | null>(null);
  const mark = live ? `${live.appId}/${live.unlocked}` : null;
  useEffect(() => {
    if (mark && seen.current && seen.current !== mark) router.refresh();
    seen.current = mark;
  }, [mark, router]);
  const game = live ?? last;
  if (!game) return null;
  const minutes = last && last.appId === game.appId ? last.playtimeMinutes : 0;
  const left = game.total - game.unlocked;
  return (
    <section aria-label={live ? "Jogando agora" : "Último jogo"} className="desk-panel grid gap-4 p-3 sm:grid-cols-[17rem_minmax(0,1fr)] sm:gap-5 sm:p-4">
      <WideCover game={game} eager className="rounded-sm" />
      <div className="flex min-w-0 flex-col">
        <p className="text-xs font-medium text-blue-ink">{live ? "Jogando agora" : "Último jogo"}</p>
        <h2 className="display mt-0.5 truncate text-2xl">{game.name}</h2>
        {game.total > 0 && (
          <div className="mt-3">
            <p className="nums mb-1.5 flex justify-between gap-4 text-sm text-ink-2">
              <span>
                {game.unlocked} de {game.total} conquistas{left > 0 && `, ${left === 1 ? "falta 1" : `faltam ${left}`}`}
              </span>
              <span className="font-semibold text-ink">{percent(game.unlocked, game.total)}%</span>
            </p>
            <ProgressBar unlocked={game.unlocked} total={game.total} label={`Progresso em ${game.name}`} />
          </div>
        )}
        {minutes > 0 && <p className="nums mt-2 text-xs text-ink-3">{hours(minutes)} jogadas</p>}
        <div className="mt-4 flex flex-wrap gap-2 sm:mt-auto sm:pt-4">
          {inside && !live && <PlayButton appId={game.appId} name={game.name} />}
          <Button asChild variant={inside && !live ? "outline" : "primary"}>
            <Link href={gameHref(game.appId)}>{left > 0 || game.total === 0 ? "Ver o que falta" : "Ver conquistas"}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
