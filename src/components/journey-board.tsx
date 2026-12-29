"use client";

import { Archive, ArchiveRestore, ChevronDown, ChevronsDownUp, ChevronsUpDown, ChevronUp, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useOptimistic, useRef, useTransition } from "react";
import { toast } from "sonner";
import { compactJourney, removeFromJourney, reorderJourney, restoreJourney, updateJourney, type ActionResult } from "@/app/actions";
import { CATEGORY_SHORT } from "@/lib/classify";
import { day, plural } from "@/lib/format";
import { achievementHref, gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import type { Category, Game, JourneyEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AchievementIcon, GameCover, WideCover } from "./art";
import { useSkin } from "./skin";
import { Mover, useDragOrder } from "./mover";
import { ProgressBar } from "./progress-bar";
import { Button } from "./ui/button";
import { Input, Select } from "./ui/field";
import { undoable } from "./use-action";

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
/** Quantas perdíveis aparecem pelo nome. O resto fica na aba Conquistas. */
const NAMED = 3;
const PRIORITY = { 1: "Alta", 2: "Média", 3: "Baixa" } as const;

export function JourneyBoard({ items }: { items: JourneyItem[] }) {
  const skin = useSkin();
  /** Vapor e Estação usam a capa deitada. */
  const wide = skin === "vapor" || skin === "estacao";
  const [pending, start] = useTransition();
  const active = items.filter((i) => !i.entry.archivedAt);
  const [order, setOrder] = useOptimistic(active, (_: JourneyItem[], next: JourneyItem[]) => next);
  const archived = items.filter((i) => i.entry.archivedAt);

  const save = (action: () => Promise<ActionResult>, preview?: JourneyItem[], done?: () => void) =>
    start(async () => {
      if (preview) setOrder(preview);
      const r = await action().catch(() => ({ ok: false as const, error: "Sem conexão. Tente novamente." }));
      if (!r.ok) toast.error(r.error);
      else done?.();
    });
  const ids = (list: JourneyItem[]) => list.map((i) => i.game.appId);
  const arrange = (next: JourneyItem[], done?: () => void) => save(() => reorderJourney(ids(next)), next, done);
  const byIds = (list: number[]) => list.flatMap((id) => order.find((i) => i.game.appId === id) ?? []);
  const { drag, grab } = useDragOrder(ids(order), (list) => arrange(byIds(list)));
  const shown = drag ? byIds(drag.ids) : order;
  const move = (from: number, to: number) => {
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    arrange(next);
  };

  // Tudo que tira um jogo do lugar tem volta por alguns segundos.
  const sort = () => {
    const before = ids(order);
    arrange(
      [...order].sort((a, b) => a.entry.priority - b.entry.priority),
      () => undoable("Lista ordenada por prioridade.", () => reorderJourney(before)),
    );
  };
  const remove = ({ entry, game }: JourneyItem) => {
    const before = ids(order);
    save(
      () => removeFromJourney(game.appId),
      order.filter((i) => i.game.appId !== game.appId),
      () => undoable(`${game.name} removido da lista.`, () => restoreJourney({ appId: game.appId, priority: entry.priority, targetDate: entry.targetDate, compact: entry.compact, order: before })),
    );
  };
  const archive = ({ game }: JourneyItem) =>
    save(
      () => updateJourney({ appId: game.appId, archived: true }),
      order.filter((i) => i.game.appId !== game.appId),
      () => undoable(`${game.name} arquivado.`, () => updateJourney({ appId: game.appId, archived: false })),
    );

  const compact = (appIds: number[], on: boolean) =>
    save(
      () => (appIds.length === 1 ? updateJourney({ appId: appIds[0], compact: on }) : compactJourney({ ids: appIds, compact: on })),
      order.map((i) => (appIds.includes(i.game.appId) ? { ...i, entry: { ...i.entry, compact: on } } : i)),
    );
  // Abrir ou minimizar troca o cartão inteiro, e o botão apertado some junto: o foco vai para o do cartão novo.
  const folded = useRef<number | null>(null);
  useEffect(() => {
    if (folded.current === null || (document.activeElement && document.activeElement !== document.body)) return;
    const button = document.querySelector<HTMLButtonElement>(`[data-ordem="${folded.current}"] [data-dobra]:not(:disabled)`);
    if (!button) return;
    folded.current = null;
    button.focus({ preventScroll: true });
  });
  const fold = (id: number, on: boolean) => {
    folded.current = id;
    compact([id], on);
  };
  const allCompact = order.every((i) => i.entry.compact);

  return (
    <>
      {order.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-3">
          <Button size="sm" disabled={pending} onClick={() => compact(order.map((i) => i.game.appId), !allCompact)}>
            {allCompact ? <ChevronsUpDown /> : <ChevronsDownUp />} {allCompact ? "Abrir todos" : "Minimizar todos"}
          </Button>
          {order.length > 1 && (
            <Button size="sm" disabled={pending} onClick={sort}>
              Ordenar por prioridade
            </Button>
          )}
        </div>
      )}
      {order.length === 0 && <p className="text-ink-2">Nenhum jogo ativo na lista.</p>}
      <ol className={cn("grid items-start", allCompact ? "gap-3" : "gap-4 sm:gap-6", drag && "cursor-grabbing select-none")}>
        {shown.map((item, index) => {
          const { entry, game, missable, unchecked, next, groups } = item;
          const held = drag?.id === game.appId;
          const done = gameState(game) === "completed";
          const missing = game.total - game.unlocked;
          const mover = order.length > 1 && (
            <Mover name={game.name} index={index} count={order.length} grab={(e, moved) => grab(game.appId, e, moved)} move={(to) => move(index, to)} />
          );
          if (entry.compact) {
            return (
              <li data-linha="jogo" data-acende data-ordem={game.appId} key={game.appId} className={cn("relative flex min-w-0 items-center gap-4 rounded-lg border border-line bg-panel p-3 pl-4 transition-colors hover:border-edge", held && "border-blue bg-raise opacity-80")}>
                <Link href={gameHref(game.appId)} className={cn("salta shrink-0", wide ? (skin === "estacao" ? "w-24" : "w-16") : "w-9")} tabIndex={-1} aria-hidden="true">
                  {wide ? (
                    <WideCover game={game} className="rounded-sm" />
                  ) : (
                    <span className={cn("block rounded-md p-0.5", done && "metal shine")}>
                      <GameCover game={game} small />
                    </span>
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="display min-w-0 truncate text-base">
                      {/* A linha inteira abre o jogo; os botões ficam por cima. */}
                      <Link data-estica href={gameHref(game.appId)} className="after:absolute after:inset-0 after:rounded-lg">
                        {game.name}
                      </Link>
                    </h2>
                    <span className="nums shrink-0 text-sm text-ink-2 max-sm:hidden">
                      {game.total > 0 ? `${percent(game.unlocked, game.total)}%` : "…"}
                      {game.total > 0 && !done && `, ${missing === 1 ? "falta 1" : `faltam ${missing}`}`}
                    </span>
                  </div>
                  {/* No celular a porcentagem vai para a linha da barra, e o nome usa a linha dele inteira. */}
                  <div className="mt-2 flex items-center gap-3">
                    <ProgressBar unlocked={game.unlocked} total={game.total} label={`Progresso em ${game.name}`} />
                    <span className="nums shrink-0 text-xs text-ink-2 sm:hidden">{game.total > 0 ? `${percent(game.unlocked, game.total)}%` : "…"}</span>
                  </div>
                </div>
                <div className="relative z-10 flex shrink-0 gap-0.5">
                  {mover}
                  <Button variant="quiet" size="icon-sm" aria-label={`Abrir ${game.name} na lista`} title="Abrir" aria-expanded={false} disabled={pending} data-dobra onClick={() => fold(game.appId, false)}>
                    <ChevronDown />
                  </Button>
                </div>
              </li>
            );
          }
          return (
            <li data-acende data-ordem={game.appId} key={game.appId} className={cn("grid gap-x-4 rounded-lg border border-line bg-panel p-4 sm:gap-x-6 sm:p-6", wide ? cn("grid-cols-[6rem_minmax(0,1fr)]", skin === "estacao" ? "sm:grid-cols-[18rem_minmax(0,1fr)]" : "sm:grid-cols-[13rem_minmax(0,1fr)]") : "grid-cols-[4rem_minmax(0,1fr)] sm:grid-cols-[6rem_minmax(0,1fr)]", held && "border-blue bg-raise opacity-80")}>
              <Link href={gameHref(game.appId)} className={cn("self-start rounded-md sm:row-span-2", !wide && "p-0.5", !wide && done && "metal")} tabIndex={-1} aria-hidden="true">
                {wide ? <WideCover game={game} className="rounded-sm" /> : <GameCover game={game} small />}
              </Link>
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="display min-w-0 text-lg">
                    <Link href={gameHref(game.appId)} className="hover:underline hover:underline-offset-4">
                      {game.name}
                    </Link>
                  </h2>
                  <div className="-mr-2 -mt-1 flex shrink-0 gap-0.5">
                    {mover}
                    <Button variant="quiet" size="icon-sm" aria-label={`Minimizar ${game.name}`} title="Minimizar" aria-expanded disabled={pending} data-dobra onClick={() => fold(game.appId, true)}>
                      <ChevronUp />
                    </Button>
                  </div>
                </div>
                <p className="nums mt-1 text-sm text-ink-2">
                  {game.total > 0
                    ? done
                      ? `Todas as ${game.total} conquistas desbloqueadas`
                      : `${percent(game.unlocked, game.total)}%, ${missing === 1 ? "falta 1 conquista" : `faltam ${missing} conquistas`}`
                    : "Aguardando atualização"}
                  {entry.targetDate && `, prazo em ${day(entry.targetDate)}`}
                </p>
                <ProgressBar unlocked={game.unlocked} total={game.total} label={`Progresso em ${game.name}`} className="mt-4" />
              </div>
              <div className="col-span-2 mt-5 grid content-start gap-5 sm:col-span-1 sm:col-start-2">
                {missable.length > 0 && (
                  <p className="text-sm">
                    <span className="font-medium text-rose">{missable.length === 1 ? "Pode ser perdida" : `${missable.length} podem ser perdidas`}:</span>{" "}
                    {missable.slice(0, NAMED).map((m, i) => (
                      <span key={m.apiName}>
                        {i > 0 && ", "}
                        <Link href={achievementHref(game.appId, m.apiName)} className="underline decoration-rose/50 underline-offset-4 hover:decoration-rose">
                          {m.name}
                        </Link>
                      </span>
                    ))}
                    {missable.length > NAMED && (
                      <>
                        {" e "}
                        <Link href={`${gameHref(game.appId)}?aba=conquistas&filtro=missable`} className="underline decoration-rose/50 underline-offset-4 hover:decoration-rose">
                          mais {missable.length - NAMED}
                        </Link>
                      </>
                    )}
                    . Conclua antes de avançar na história.
                  </p>
                )}
                {next.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-sm font-medium">Próximas conquistas</h3>
                    <ul className="-mx-1.5">
                      {next.map((a) => (
                        <li key={a.apiName}>
                          <Link href={achievementHref(game.appId, a.apiName)} className="flex h-11 items-center gap-3 rounded-md px-1.5 text-sm hover:bg-raise">
                            <AchievementIcon achievement={a} className="size-8" />
                            <span className="truncate">{a.name}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {!done && groups.length > 0 && (
                  <p className="nums flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
                    {groups.map((g) => (
                      <span key={g.category}>
                        {CATEGORY_SHORT[g.category]} {g.done}/{g.total}
                      </span>
                    ))}
                  </p>
                )}
                {!done && unchecked > 0 && (
                  <p className="text-xs text-ink-3">
                    Sem informação de perdíveis para {plural(unchecked, "conquista", "conquistas")}.{" "}
                    <Link href={`${gameHref(game.appId)}?aba=roteiro`} className="text-ink-2 underline underline-offset-3">
                      Ver roteiro
                    </Link>
                  </p>
                )}
                <div className="flex flex-wrap items-end gap-x-3 gap-y-4 border-t border-line pt-5">
                  <label className="grid gap-1.5 text-xs text-ink-2">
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
                  <label className="grid gap-1.5 text-xs text-ink-2">
                    Prazo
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
                  {/* Guardar e tirar são coisas diferentes: cada uma com o nome escrito e longe uma da outra. */}
                  <span className="flex flex-wrap gap-3 max-sm:w-full sm:ml-auto">
                    <Button variant={done ? "primary" : "outline"} disabled={pending} onClick={() => archive(item)}>
                      <Archive /> Arquivar
                    </Button>
                    <Button variant="quiet" className="px-3" aria-label={`Remover ${game.name} da lista`} disabled={pending} onClick={() => remove(item)}>
                      <X /> Remover da lista
                    </Button>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {archived.length > 0 && (
        <details className="mt-12">
          <summary className="cursor-pointer text-ink-2">Arquivados ({archived.length})</summary>
          <ul className="mt-4">
            {archived.map(({ game }) => (
              <li key={game.appId} className="flex items-center gap-4 border-b border-line py-3">
                {wide ? <WideCover game={game} className="w-16 shrink-0 rounded-sm" /> : <GameCover game={game} small className="w-9" />}
                <Link href={gameHref(game.appId)} className="min-w-0 flex-1 truncate">
                  {game.name}
                </Link>
                <span className="nums text-sm text-ink-2">{percent(game.unlocked, game.total)}%</span>
                <Button variant="quiet" size="sm" aria-label={`Reativar ${game.name}`} disabled={pending} onClick={() => save(() => updateJourney({ appId: game.appId, archived: false }))}>
                  <ArchiveRestore /> Reativar
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
