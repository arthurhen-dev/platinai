import Link from "next/link";
import { ago, hours } from "@/lib/format";
import { gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import type { Game, GameState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { WideCover } from "../art";
import { stateText } from "../game-card";
import { ProgressBar } from "../progress-bar";

const STATUS: Record<GameState, { label: string; mark: string }> = {
  completed: { label: "Platinado", mark: "bg-done" },
  in_progress: { label: "Iniciado", mark: "bg-blue" },
  not_started: { label: "Não iniciado", mark: "border border-ink-3" },
  unavailable: { label: "Sem conquistas", mark: "bg-edge" },
  unread: { label: "Carregando", mark: "bg-edge" },
};

export function Status({ game, className }: { game: Game; className?: string }) {
  const { label, mark } = gameState(game) === "unread" && game.achStatus !== "pending" ? { ...STATUS.unread, label: "Não carregado" } : STATUS[gameState(game)];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span className={cn("size-2 shrink-0 rounded-[2px]", mark)} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Vapor: cartão de capa deitada, com tudo que importa à vista. `note` troca a última linha. */
export function DeskCard({ game: g, note }: { game: Game; note?: string }) {
  const done = gameState(g) === "completed";
  return (
    <Link href={gameHref(g.appId)} className="desk-card flex h-full min-w-0 flex-col">
      <WideCover game={g} />
      <span className="flex flex-1 flex-col p-3.5">
        <span className="truncate text-[0.9375rem] font-semibold leading-snug" title={g.name}>
          {g.name}
        </span>
        <span className="nums mt-2 flex justify-between gap-2 text-xs text-ink-2">
          <span className="truncate">{stateText(g)}</span>
          {g.total > 0 && <span className={cn("shrink-0 font-semibold", done ? "text-done" : "text-ink")}>{percent(g.unlocked, g.total)}%</span>}
        </span>
        <ProgressBar unlocked={g.unlocked} total={g.total} label={`Progresso em ${g.name}`} className={cn("mt-1.5", g.total === 0 && "invisible")} />
        <span className="nums mt-2.5 flex justify-between gap-2 text-xs text-ink-3">
          {note ? <span className="truncate">{note}</span> : <Status game={g} />}
          {g.playtimeMinutes > 0 && <span className="shrink-0">{hours(g.playtimeMinutes)}</span>}
        </span>
      </span>
    </Link>
  );
}

export function DeskGrid({ games, note }: { games: Game[]; note?: (g: Game) => string | undefined }) {
  return (
    <ul className="desk-grid">
      {games.map((g) => (
        <li key={g.appId} className="min-w-0">
          <DeskCard game={g} note={note?.(g)} />
        </li>
      ))}
    </ul>
  );
}

/** Colunas da lista. O cabeçalho e as linhas usam as mesmas. */
export const COLUMNS = "grid grid-cols-[4rem_minmax(0,1fr)_3rem] items-center gap-x-3 md:grid-cols-[4rem_minmax(0,1fr)_7.5rem_5rem_9rem_3rem] md:gap-x-4 xl:grid-cols-[4rem_minmax(0,1fr)_8rem_8rem_6rem_14rem_3.5rem]";

export function DeskRow({ game: g }: { game: Game }) {
  const done = gameState(g) === "completed";
  return (
    <Link href={gameHref(g.appId)} className={cn(COLUMNS, "desk-row px-3 py-2 text-sm")}>
      <WideCover game={g} className="w-16 rounded-sm" />
      <span className="min-w-0">
        <span className="block truncate text-base font-medium">{g.name}</span>
        <span className="nums block truncate text-xs text-ink-2 md:hidden">{stateText(g)}</span>
      </span>
      <Status game={g} className="text-ink-2 max-xl:hidden" />
      <span className="nums truncate text-ink-2 max-md:hidden">{g.lastPlayedAt ? ago(g.lastPlayedAt) : g.playtimeMinutes ? "" : "Nunca jogado"}</span>
      <span className="nums text-right text-ink-2 max-md:hidden">{g.playtimeMinutes > 0 ? hours(g.playtimeMinutes) : ""}</span>
      <span className="max-md:hidden">
        <span className="nums block text-xs text-ink-2">{stateText(g)}</span>
        {g.total > 0 && <ProgressBar unlocked={g.unlocked} total={g.total} label={`Progresso em ${g.name}`} className="mt-1" />}
      </span>
      <span className={cn("nums text-right font-semibold", done && "text-done")}>{g.total > 0 ? `${percent(g.unlocked, g.total)}%` : ""}</span>
    </Link>
  );
}
