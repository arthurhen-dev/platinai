"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { achievementHref, gameHref } from "@/lib/links";
import type { Playing } from "@/lib/playing";
import { AchievementIcon, GameCover, WideCover } from "./art";
import { useSkin } from "./skin";
import { ProgressBar } from "./progress-bar";
import { Tag } from "./tags";
import { Button } from "./ui/button";

/** Consulta a cada minuto, só enquanto a tela está visível. */
export function useNowPlaying(enabled = true) {
  const [game, setGame] = useState<Playing | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const check = async () => {
      if (document.hidden) return;
      const body = await fetch("/api/now-playing")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (alive && body) setGame(body.name ? body : null);
    };
    void check();
    const timer = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [enabled]);
  return game;
}

/** Com um jogo aberto, mostra ele. Sem, mostra o último jogado, que já vem pronto do servidor. */
export function NowPlaying({ last }: { last: Playing | null }) {
  const live = useNowPlaying();
  const game = live ?? last;
  const router = useRouter();
  const cine = useSkin() === "estacao";
  // Saiu uma conquista enquanto a tela estava aberta: atualiza o resto da página.
  const seen = useRef<string | null>(null);
  const mark = live ? `${live.appId}/${live.unlocked}` : null;
  useEffect(() => {
    if (mark && seen.current && seen.current !== mark) router.refresh();
    seen.current = mark;
  }, [mark, router]);
  if (!game) return null;
  const next = game.next.length > 0 && (
    <div className="min-w-0">
      <h3 className="mb-1 text-sm font-medium">Próximas conquistas</h3>
      <ul>
        {game.next.map((a) => (
          <li key={a.apiName}>
            <Link href={achievementHref(game.appId, a.apiName)} className="flex min-h-11 items-center gap-3 rounded-md hover:bg-raise">
              <AchievementIcon achievement={{ ...a, unlocked: false }} className="size-8" />
              <span className="min-w-0 flex-1 truncate text-sm">{a.name}</span>
              {a.missable && <Tag tone="rose">Perdível</Tag>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
  const open = (
    <Button asChild variant="primary" className="mt-4 self-start">
      <Link href={gameHref(game.appId)}>{game.unlocked < game.total ? "Ver o que falta" : "Ver conquistas"}</Link>
    </Button>
  );
  if (cine) {
    return (
      <section aria-label={live ? "Jogando agora" : "Último jogo"} className="cine-agora mt-6">
        <div className="relative">
          <WideCover game={game} scenic eager />
          <div className="cine-legenda">
            <p className="text-sm text-blue-ink">{live ? "Jogando agora" : "Último jogo"}</p>
            <h2 className="display mt-1 line-clamp-2 text-2xl">{game.name}</h2>
          </div>
        </div>
        <div className="flex flex-col gap-5 p-4">
          <div className="flex flex-col">
            {game.total > 0 && (
              <>
                <p className="nums mb-2.5 text-sm text-ink-2">
                  {game.unlocked} de {game.total} conquistas
                </p>
                <ProgressBar unlocked={game.unlocked} total={game.total} label={`Progresso em ${game.name}`} />
              </>
            )}
            {open}
          </div>
          {next}
        </div>
      </section>
    );
  }
  return (
    <section aria-label={live ? "Jogando agora" : "Último jogo"} className="mt-6 grid gap-x-10 gap-y-6 rounded-lg border border-blue bg-blue-deep p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 gap-4">
        <GameCover game={game} className="w-20 shrink-0 self-start sm:w-24" />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-sm text-blue-ink">{live ? "Jogando agora" : "Último jogo"}</p>
          <h2 className="display line-clamp-2 text-xl">{game.name}</h2>
          {game.total > 0 && (
            <>
              <p className="nums mb-2 mt-1 text-sm text-ink-2">
                {game.unlocked} de {game.total} conquistas
              </p>
              <ProgressBar unlocked={game.unlocked} total={game.total} label={`Progresso em ${game.name}`} className="h-1.5 bg-edge/50" />
            </>
          )}
          {open}
        </div>
      </div>
      {next}
    </section>
  );
}
