"use client";

import { LayoutGrid, List, Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { savePreferences } from "@/app/actions";
import { gameState, sortGames } from "@/lib/progress";
import { matches } from "@/lib/text";
import type { Game, GameState, LibrarySort, LibraryView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GameCard, GameRow } from "./game-card";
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
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input type="search" value={query} placeholder="Buscar jogo" className="pl-9" onChange={(e) => (setQuery(e.target.value), reset())} />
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
        <div className="flex rounded-md border border-edge" role="group" aria-label="Visualização">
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
              className={cn("grid size-[2.375rem] place-items-center rounded-[6px]", view === v ? "bg-raise text-ink" : "text-ink-3 hover:text-ink")}
            >
              {v === "grid" ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
            </button>
          ))}
        </div>
      </div>

      <div className="scroll-hide -mx-4 mt-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrar jogos">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => (setFilter(f.id), reset())}
            className={cn(
              "nums h-9 shrink-0 rounded-control px-3.5 text-sm transition-colors",
              filter === f.id ? "bg-cta font-medium text-on-cta" : "text-ink-2 hover:bg-raise hover:text-ink",
            )}
          >
            {f.label} <span className={filter === f.id ? "opacity-70" : "text-ink-3"}>{count(f.id)}</span>
          </button>
        ))}
      </div>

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
