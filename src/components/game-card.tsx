import Link from "next/link";
import { ago, hours } from "@/lib/format";
import { gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GameCover, WideCover } from "./art";
import { Medal } from "./medal";
import { ProgressBar } from "./progress-bar";

export function stateText(g: Game): string {
  const s = gameState(g);
  if (s === "unavailable") return "Sem conquistas na Steam";
  if (s === "unread") {
    return g.achStatus === "private" ? "Perfil privado na Steam" : g.achStatus === "error" ? "A Steam não respondeu" : "Aguardando atualização";
  }
  if (s === "completed") return `${g.total} de ${g.total}`;
  return `${g.unlocked} de ${g.total}`;
}

/** `left`, usado no Início, troca "13 de 16" por "Faltam 3" e põe a medalha ao lado da porcentagem. */
export function GameCard({ game: g, left, tags }: { game: Game; left?: boolean; tags?: boolean }) {
  const done = gameState(g) === "completed";
  return (
    <Link href={gameHref(g.appId)} data-jogo className="game-card group block min-w-0">
      {/* Jogo em 100% ganha uma moldura no lugar da barra azul. */}
      <span className="salta">
        <span className={cn("cover block rounded-md p-[3px]", done && "metal shine")}>
          <GameCover game={g} className="transition-[filter] duration-200 group-hover:brightness-110" />
        </span>
      </span>
      <span className="legenda">
        <span className="mt-2 block px-[3px]">
          <span className="line-clamp-2 text-sm font-medium leading-snug">{g.name}</span>
        </span>
        <span className="nums mt-1 flex justify-between gap-2 px-[3px] text-xs text-ink-2">
        <span>{left && g.total > g.unlocked ? `${g.total - g.unlocked === 1 ? "Falta" : "Faltam"} ${g.total - g.unlocked}` : stateText(g)}</span>
        {g.total > 0 && (
          <span className={cn("flex shrink-0 items-center gap-1", done ? "font-semibold text-done" : "text-ink")}>
            {left && <Medal className="text-blue-ink" />}
            {percent(g.unlocked, g.total)}%
          </span>
        )}
      </span>
      {/* Sem barra, o espaço dela continua: as linhas de texto ficam na mesma altura na fileira inteira. */}
        {g.total > 0 && !done ? <ProgressBar unlocked={g.unlocked} total={g.total} label={`Progresso em ${g.name}`} className="mx-[3px] mt-2 w-auto" /> : <span className="mt-2 block h-1" />}
      {tags && <span className="mt-2 block min-h-[1.4em] truncate px-[3px] text-xs text-ink-3">{g.tags.slice(0, 2).join(", ")}</span>}
      </span>
    </Link>
  );
}

/** `wide`: capa deitada no lugar da em pé. */
export function GameRow({ game: g, wide }: { game: Game; wide?: boolean }) {
  const done = gameState(g) === "completed";
  return (
    <Link href={gameHref(g.appId)} data-jogo="linha" data-acende={wide || undefined} className={cn("grid items-center gap-x-4 border-b border-line py-2 hover:bg-panel md:px-2", wide ? "grid-cols-[5.5rem_1fr_auto] md:grid-cols-[7rem_minmax(0,1fr)_7rem_6rem_12rem_3.5rem]" : "grid-cols-[2.5rem_1fr_auto] md:grid-cols-[2.5rem_minmax(0,1fr)_7rem_6rem_12rem_3.5rem]")}>
      <span className="salta">
        {wide ? (
          <WideCover game={g} className="rounded-sm" />
        ) : (
          <span className={cn("block rounded-sm", done && "shine ring-2 ring-done-2")}>
            <GameCover game={g} small className="w-10" />
          </span>
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{g.name}</span>
        <span className="nums text-xs text-ink-2 md:hidden">{stateText(g)}</span>
      </span>
      <span className="nums hidden text-sm text-ink-2 md:block">{g.lastPlayedAt ? ago(g.lastPlayedAt) : g.playtimeMinutes ? "" : "Nunca jogado"}</span>
      <span className="nums hidden text-right text-sm text-ink-2 md:block">{g.playtimeMinutes > 0 ? hours(g.playtimeMinutes) : ""}</span>
      <span className="hidden md:block">
        <span className="nums block text-xs text-ink-2">{stateText(g)}</span>
        {g.total > 0 && <ProgressBar unlocked={g.unlocked} total={g.total} label={`Progresso em ${g.name}`} className="mt-2" />}
      </span>
      <span className={cn("nums text-right font-semibold", done ? "text-done" : "text-ink")}>
        {g.total > 0 ? `${percent(g.unlocked, g.total)}%` : ""}
      </span>
    </Link>
  );
}
