"use client";

import { LayoutGrid, List, Search } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { savePreferences } from "@/app/actions";
import { plural } from "@/lib/format";
import { gameHref } from "@/lib/links";
import { gameState, sortGames } from "@/lib/progress";
import { matches } from "@/lib/text";
import type { Game, GameState, LibrarySort, LibraryView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GameCover } from "./art";
import { GameCard, GameRow } from "./game-card";
import { Medal } from "./medal";
import { Button } from "./ui/button";
import { Input, Select } from "./ui/field";

const FILTERS: { id: "all" | GameState; label: string }[] = [
  { id: "all", label: "Todos os jogos" },
  { id: "completed", label: "Platinados" },
  { id: "in_progress", label: "Começados" },
  { id: "not_started", label: "Sem começar" },
  { id: "unavailable", label: "Sem conquistas" },
];
export const SORTS: { id: LibrarySort; label: string }[] = [
  { id: "recent", label: "Jogados recentemente" },
  { id: "playtime", label: "Mais jogados" },
  { id: "percent_desc", label: "Maior porcentagem" },
  { id: "percent_asc", label: "Menor porcentagem" },
  { id: "name", label: "Ordem alfabética" },
];
const PAGE = 60;

/** Os jogos em 100%, na frente de todos, em uma vitrine que rola para o lado. */
function Platinums({ games }: { games: Game[] }) {
  const done = games.filter((g) => gameState(g) === "completed").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  if (!done.length) return null;
  return (
    <section className="showcase mt-7 rounded-lg px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5" aria-labelledby="platinados">
      <div className="relative z-10 mb-4 flex items-center justify-between gap-4">
        <h2 id="platinados" className="display flex items-center gap-2.5 text-xl">
          <Medal className="size-6 text-blue-ink" /> Platinados
        </h2>
        <Link href="/concluidos" className="-my-2.5 shrink-0 py-2.5 text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
          Ver {done.length === 1 ? "a platina" : `as ${done.length}`}
        </Link>
      </div>
      {/* Folga em cima e embaixo para a capa crescer e a luz dela se espalhar: lista que rola corta o que passa da borda. */}
      <ul className="scroll-hide -mx-4 -mb-5 -mt-15 flex snap-x gap-4 overflow-x-auto px-4 pb-6 pt-16 sm:-mx-6 sm:gap-5 sm:px-6">
        {done.slice(0, 30).map((g) => (
          <li key={g.appId} className="w-32 shrink-0 snap-start scroll-ml-6 sm:w-40">
            <Link href={gameHref(g.appId)} data-jogo className="group block">
              <span className="salta">
                <span className="metal shine block rounded-md p-[3px]">
                  <GameCover game={g} large />
                </span>
              </span>
              <span className="legenda">
                <span className="mt-2 block truncate text-sm font-semibold">{g.name}</span>
                <span className="nums block text-[0.8125rem] text-ink-2">{plural(g.total, "conquista", "conquistas")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Library({ games, view: initialView, sort: initialSort, filter: initialFilter = "all", tag: initialTag = "" }: { games: Game[]; view: LibraryView; sort: LibrarySort; filter?: "all" | GameState; tag?: string }) {
  const [tag, setTag] = useState(initialTag);
  const [filter, setFilter] = useState(initialFilter);
  const [sort, setSort] = useState(initialSort);
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const q = useDeferredValue(query.trim());

  const unread = games.filter((g) => gameState(g) === "unread").length;
  const filters = unread ? [...FILTERS, { id: "unread" as const, label: "Ainda carregando" }] : FILTERS;
  const shown = useMemo(
    () => sortGames(games.filter((g) => (filter === "all" || gameState(g) === filter) && (!tag || g.tags.includes(tag)) && matches(g.name, q)), sort),
    [games, filter, sort, q, tag],
  );
  // Só tags que juntam jogos: das mais comuns na biblioteca para as menos.
  const tags = useMemo(() => {
    const total = new Map<string, number>();
    for (const g of games) for (const t of g.tags) total.set(t, (total.get(t) ?? 0) + 1);
    return [...total].filter(([t, n]) => n > 1 || t === initialTag).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"));
  }, [games, initialTag]);
  const count = (id: string) => (id === "all" ? games.length : games.filter((g) => gameState(g) === id).length);
  const reset = () => setLimit(PAGE);

  return (
    <>
      <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:items-center">
        <label className="relative col-span-2 sm:w-72 lg:w-80">
          <span className="sr-only">Buscar jogo</span>
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input type="search" value={query} placeholder="Buscar jogo" className="pl-10" onChange={(e) => (setQuery(e.target.value), reset())} />
        </label>
        {tags.length > 0 && (
          <Select aria-label="Filtrar por tag" wrap="col-span-2 sm:w-52" value={tag} onChange={(e) => (setTag(e.target.value), reset())}>
            <option value="">Todas as tags</option>
            {tags.map(([t, n]) => (
              <option key={t} value={t}>
                {t} ({n})
              </option>
            ))}
          </Select>
        )}
        <Select
          aria-label="Ordenar por"
          wrap="sm:ml-auto sm:w-56"
          value={sort}
          onChange={(e) => {
            const value = e.target.value as LibrarySort;
            setSort(value);
            void savePreferences({ librarySort: value });
          }}
        >
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
        <div className="flex h-10 rounded-control border border-edge p-[3px] pointer-coarse:h-11" role="group" aria-label="Visualização">
          {(["grid", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              aria-label={v === "grid" ? "Capas" : "Lista"}
              title={v === "grid" ? "Capas" : "Lista"}
              onClick={() => {
                setView(v);
                void savePreferences({ libraryView: v });
              }}
              className={cn("grid aspect-square h-full place-items-center rounded-[calc(var(--radius-control)-3px)] transition-colors", view === v ? "bg-raise text-ink" : "text-ink-3 hover:text-ink")}
            >
              {v === "grid" ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
            </button>
          ))}
        </div>
      </div>

      <div className="scroll-hide -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrar jogos">
        {filters.filter((f) => f.id === "all" || f.id === filter || count(f.id) > 0).map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => (setFilter(f.id), reset())}
            className="chip nums"
          >
            {f.label} <span className={filter === f.id ? "opacity-70" : "text-ink-3"}>{count(f.id)}</span>
          </button>
        ))}
      </div>

      {filter === "all" && !tag && !q && view === "grid" && <Platinums games={games} />}

      <div className="mt-6">
        {shown.length === 0 ? (
          <div className="py-10">
            <p>{q ? `Nenhum jogo com “${query.trim()}” neste filtro.` : "Nenhum jogo por aqui."}</p>
            <Button className="mt-4" onClick={() => (setQuery(""), setFilter("all"), setTag(""), reset())}>
              Mostrar todos os jogos
            </Button>
          </div>
        ) : view === "grid" ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-7 min-[430px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {shown.slice(0, limit).map((g) => (
              <li key={g.appId}>
                <GameCard game={g} tags />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="border-t border-line">
            {shown.slice(0, limit).map((g) => (
              <li key={g.appId}>
                <GameRow game={g} />
              </li>
            ))}
          </ul>
        )}
        {shown.length > limit && (
          <div className="mt-8 text-center">
            <Button onClick={() => setLimit(limit + PAGE)}>Mostrar mais {Math.min(PAGE, shown.length - limit)}</Button>
          </div>
        )}
      </div>
    </>
  );
}
