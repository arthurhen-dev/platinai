"use client";

import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ChevronsDownUp, ChevronsUpDown, X } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { compactJourney, removeFromJourney, reorderJourney, updateJourney, type ActionResult } from "@/app/actions";
import { CATEGORY_SHORT } from "@/lib/classify";
import { day, plural } from "@/lib/format";
import { achievementHref, gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import type { Category, Game, JourneyEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AchievementIcon, GameCover } from "./art";
import { ProgressBar } from "./progress-bar";
import { Tag } from "./tags";
import { Button } from "./ui/button";
import { Input, Select } from "./ui/field";

interface Slim {
  apiName: string;
  name: string;
  iconUrl: string | null;
  iconGrayUrl: string | null;
  unlocked: boolean;
}
export interface JourneyItem {
  entry: JourneyEntry;
  game: Game;
  missable: Slim[];
  unchecked: number;
  next: Slim[];
  groups: { category: Category; done: number; total: number }[];
}
const PRIORITY = { 1: "Alta", 2: "Média", 3: "Baixa" } as const;

export function JourneyBoard({ items }: { items: JourneyItem[] }) {
  const [pending, start] = useTransition();
  const active = items.filter((i) => !i.entry.archivedAt);
  const [order, setOrder] = useOptimistic(active, (_: JourneyItem[], next: JourneyItem[]) => next);
  const archived = items.filter((i) => i.entry.archivedAt);

  const save = (action: () => Promise<ActionResult>, preview?: JourneyItem[]) =>
    start(async () => {
      if (preview) setOrder(preview);
      const r = await action().catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
      if (!r.ok) toast.error(r.error);
    });
  const arrange = (next: JourneyItem[]) => save(() => reorderJourney(next.map((i) => i.game.appId)), next);
  const move = (from: number, to: number) => {
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    arrange(next);
  };

  const compact = (appIds: number[], on: boolean) =>
    save(
      () => (appIds.length === 1 ? updateJourney({ appId: appIds[0], compact: on }) : compactJourney({ ids: appIds, compact: on })),
      order.map((i) => (appIds.includes(i.game.appId) ? { ...i, entry: { ...i.entry, compact: on } } : i)),
    );
  const allCompact = order.every((i) => i.entry.compact);

  return (
    <>
      {order.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          <Button size="sm" disabled={pending} onClick={() => compact(order.map((i) => i.game.appId), !allCompact)}>
            {allCompact ? <ChevronsUpDown /> : <ChevronsDownUp />} {allCompact ? "Abrir todos" : "Minimizar todos"}
          </Button>
          {order.length > 1 && (
            <Button size="sm" disabled={pending} onClick={() => arrange([...order].sort((a, b) => a.entry.priority - b.entry.priority))}>
              Ordenar por prioridade
            </Button>
          )}
        </div>
      )}
      {order.length === 0 && <p className="text-ink-2">Nenhum jogo ativo. Os arquivados estão abaixo.</p>}
      <ol className="grid gap-3 lg:grid-cols-2">
        {order.map(({ entry, game, missable, unchecked, next, groups }, index) => {
          const done = gameState(game) === "completed";
          const missing = game.total - game.unlocked;
          const arrows = (
            <>
              <Button variant="quiet" size="icon-sm" aria-label={`Subir ${game.name}`} disabled={index === 0 || pending} onClick={() => move(index, index - 1)}>
                <ArrowUp />
              </Button>
              <Button variant="quiet" size="icon-sm" aria-label={`Descer ${game.name}`} disabled={index === order.length - 1 || pending} onClick={() => move(index, index + 1)}>
                <ArrowDown />
              </Button>
            </>
          );
          if (entry.compact) {
            return (
              <li data-linha="jogo" key={game.appId} className="relative flex min-w-0 items-center gap-3 rounded-lg border border-line bg-panel p-2.5 pr-2 transition-colors hover:border-edge">
                <Link href={gameHref(game.appId)} className="salta w-9 shrink-0" tabIndex={-1} aria-hidden="true">
                  <span className={cn("block rounded-md p-0.5", done && "metal shine")}>
                    <GameCover game={game} small />
                  </span>
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="display min-w-0 truncate text-base">
                      {/* A linha inteira abre o jogo; os botões ficam por cima. */}
                      <Link data-estica href={gameHref(game.appId)} className="after:absolute after:inset-0 after:rounded-lg">
                        {game.name}
                      </Link>
                    </h2>
                    <span className="nums shrink-0 text-sm text-ink-2">
                      {game.total > 0 ? `${percent(game.unlocked, game.total)}%` : "…"}
                      {game.total > 0 && !done && <span className="max-sm:hidden">, {missing === 1 ? "falta 1" : `faltam ${missing}`}</span>}
                    </span>
                  </div>
                  <ProgressBar unlocked={game.unlocked} total={game.total} label={`Progresso em ${game.name}`} className="mt-1.5" />
                </div>
                <div className="relative z-10 flex shrink-0 gap-0.5">
                  <span className="contents max-sm:hidden">{arrows}</span>
                  <Button variant="quiet" size="icon-sm" aria-label={`Abrir ${game.name} na lista`} title="Abrir" aria-expanded={false} disabled={pending} onClick={() => compact([game.appId], false)}>
                    <ChevronsUpDown />
                  </Button>
                </div>
              </li>
            );
          }
          return (
            <li key={game.appId} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 rounded-lg border border-line bg-panel p-4 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-x-6 sm:p-5 lg:col-span-2">
              <Link href={gameHref(game.appId)} className={cn("self-start rounded-md p-0.5 sm:row-span-2", done && "metal")} tabIndex={-1} aria-hidden="true">
                <GameCover game={game} small />
              </Link>
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="display min-w-0 text-lg">
                    <Link href={gameHref(game.appId)} className="hover:underline hover:underline-offset-4">
                      {game.name}
                    </Link>
                  </h2>
                  <div className="-mr-2 -mt-1 flex shrink-0 gap-0.5">
                    {arrows}
                    <Button variant="quiet" size="icon-sm" aria-label={`Minimizar ${game.name}`} title="Minimizar" aria-expanded disabled={pending} onClick={() => compact([game.appId], true)}>
                      <ChevronsDownUp />
                    </Button>
                  </div>
                </div>
                <p className="nums mt-1 text-sm text-ink-2">
                  {game.total > 0
                    ? done
                      ? `Todas as ${game.total} conquistas desbloqueadas`
                      : `${percent(game.unlocked, game.total)}%, ${missing === 1 ? "falta 1 conquista" : `faltam ${missing} conquistas`}`
                    : "Buscando conquistas"}
                  {entry.targetDate && `, meta para ${day(entry.targetDate)}`}
                </p>
                <ProgressBar unlocked={game.unlocked} total={game.total} label={`Progresso em ${game.name}`} className="mt-3" />
              </div>
              <div className="col-span-2 mt-4 grid gap-4 sm:col-span-1 sm:col-start-2">
                {missable.length > 0 && (
                  <p className="text-sm">
                    <Tag tone="rose">Perdível</Tag>{" "}
                    {missable.map((m, i) => (
                      <span key={m.apiName}>
                        {i > 0 && ", "}
                        <Link href={achievementHref(game.appId, m.apiName)} className="underline decoration-rose/50 underline-offset-4 hover:decoration-rose">
                          {m.name}
                        </Link>
                      </span>
                    ))}
                    . Faça antes de avançar na história.
                  </p>
                )}
                {next.length > 0 && (
                  <div>
                    <h3 className="mb-1.5 text-sm font-medium">Próximas</h3>
                    <ul className="flex flex-wrap gap-2">
                      {next.map((a) => (
                        <li key={a.apiName} className="min-w-0 max-w-full">
                          <Link href={achievementHref(game.appId, a.apiName)} className="flex h-11 items-center gap-2.5 rounded-md border border-line bg-panel pl-1.5 pr-3 text-sm hover:border-edge">
                            <AchievementIcon achievement={a} className="size-8" />
                            <span className="truncate">{a.name}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {!done && groups.length > 0 && (
                  <p className="nums flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-ink-3">
                    {groups.map((g) => (
                      <span key={g.category}>
                        {CATEGORY_SHORT[g.category]} {g.done}/{g.total}
                      </span>
                    ))}
                  </p>
                )}
                {!done && unchecked > 0 && (
                  <p className="text-[0.8125rem] text-ink-3">
                    {plural(unchecked, "conquista", "conquistas")} que ainda não sabemos se dá para perder.{" "}
                    <Link href={`${gameHref(game.appId)}?aba=roteiro`} className="text-ink-2 underline underline-offset-3">
                      Ver roteiro
                    </Link>
                  </p>
                )}
                <div className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
                  <label className="grid gap-1 text-[0.8125rem] text-ink-2">
                    Prioridade
                    <Select
                      wrap="w-28"
                      value={entry.priority}
                      disabled={pending}
                      onChange={(e) => save(() => updateJourney({ appId: game.appId, priority: Number(e.target.value) as 1 | 2 | 3 }))}
                    >
                      {([1, 2, 3] as const).map((p) => (
                        <option key={p} value={p}>
                          {PRIORITY[p]}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <label className="grid gap-1 text-[0.8125rem] text-ink-2">
                    Terminar até
                    <Input
                      type="date"
                      className="w-40"
                      defaultValue={entry.targetDate ?? ""}
                      onBlur={(e) => {
                        const value = e.target.value || null;
                        if (value !== entry.targetDate) save(() => updateJourney({ appId: game.appId, targetDate: value }));
                      }}
                    />
                  </label>
                  <span className="ml-auto flex gap-2">
                    <Button variant={done ? "primary" : "quiet"} disabled={pending} onClick={() => save(() => updateJourney({ appId: game.appId, archived: true }))}>
                      <Archive /> {done ? "Concluir" : "Arquivar"}
                    </Button>
                    <Button variant="quiet" size="icon-sm" aria-label={`Remover ${game.name} da lista`} title="Tirar da lista" disabled={pending} onClick={() => save(() => removeFromJourney(game.appId))}>
                      <X />
                    </Button>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {archived.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-ink-2">Arquivados ({archived.length})</summary>
          <ul className="mt-3">
            {archived.map(({ game }) => (
              <li key={game.appId} className="flex items-center gap-4 border-b border-line py-2">
                <GameCover game={game} small className="w-9" />
                <Link href={gameHref(game.appId)} className="min-w-0 flex-1 truncate">
                  {game.name}
                </Link>
                <span className="nums text-sm text-ink-2">{percent(game.unlocked, game.total)}%</span>
                <Button variant="quiet" size="icon-sm" aria-label={`Reativar ${game.name}`} title="Reativar" disabled={pending} onClick={() => save(() => updateJourney({ appId: game.appId, archived: false }))}>
                  <ArchiveRestore />
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
