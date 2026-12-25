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
import { useUrl, useUrlText } from "./use-url";

const FILTERS: { id: "all" | GameState; label: string }[] = [
  { id: "all", label: "Todos os jogos" },
  { id: "completed", label: "Platinados" },
  { id: "in_progress", label: "Iniciados" },
  { id: "not_started", label: "Não iniciados" },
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
/** Quantos platinados cabem na vitrine. Os demais ficam na aba Platinas. */
const SHOWN = 30;

/** Os jogos em 100%, na frente de todos, em uma vitrine que rola para o lado. */
function Platinums({ games }: { games: Game[] }) {
  const done = games.filter((g) => gameState(g) === "completed").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  if (!done.length) return null;
  return (
    <section className="showcase mt-6 rounded-lg px-4 pb-6 pt-4 sm:px-6" aria-labelledby="platinados">
      <div className="relative z-10 mb-4 flex items-center justify-between gap-4">
        <h2 id="platinados" className="display flex items-center gap-3 text-xl">
          <Medal className="size-6 text-blue-ink" /> Platinados
        </h2>
        {done.length > SHOWN && (
          <Link href="/concluidos" className="-my-2.5 shrink-0 py-2.5 text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
            Ver todos ({done.length})
          </Link>
        )}
      </div>
      {/* Folga em cima e embaixo para a capa crescer e a luz dela se espalhar: lista que rola corta o que passa da borda. */}
      <ul className="scroll-hide -mx-4 -mb-6 -mt-15 flex snap-x gap-4 overflow-x-auto px-4 pb-6 pt-16 sm:-mx-6 sm:gap-6 sm:px-6">
        {done.slice(0, SHOWN).map((g) => (
          <li key={g.appId} className="w-32 shrink-0 snap-start scroll-ml-6 sm:w-40">
            <Link href={gameHref(g.appId)} data-jogo className="group block">
              <span className="salta">
                <span className="metal shine block rounded-md p-[3px]">
                  <GameCover game={g} large />
                </span>
              </span>
              <span className="legenda">
                <span className="mt-2 block truncate text-sm font-semibold">{g.name}</span>
                <span className="nums block text-xs text-ink-2">{plural(g.total, "conquista", "conquistas")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `ver=quase-la`, vindo do Início: os começados, do mais perto do 100% ao mais longe. */
export function Library({ games, view: initialView, sort: savedSort }: { games: Game[]; view: LibraryView; sort: LibrarySort }) {
  const [params, set] = useUrl();
  const closest = params.get("ver") === "quase-la";
  const tag = params.get("tag") ?? "";
  const filter = [...FILTERS.map((f) => f.id), "unread" as const].find((id) => id === params.get("filtro")) ?? (closest ? "in_progress" : "all");
  const sort = SORTS.find((s) => s.id === params.get("ordem"))?.id ?? (closest ? "percent_desc" : savedSort);
  const limit = Math.max(PAGE, Number(params.get("ate")) || 0);
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useUrlText("busca", { ate: null });
  const q = useDeferredValue(query.trim());

  const unread = games.filter((g) => gameState(g) === "unread").length;
  const filters = unread ? [...FILTERS, { id: "unread" as const, label: "Carregando" }] : FILTERS;
  const shown = useMemo(
    () => sortGames(games.filter((g) => (filter === "all" || gameState(g) === filter) && (!tag || g.tags.includes(tag)) && matches(g.name, q)), sort),
    [games, filter, sort, q, tag],
  );
  // Só tags que juntam jogos: das mais comuns na biblioteca para as menos.
  const tags = useMemo(() => {
    const total = new Map<string, number>();
    for (const g of games) for (const t of g.tags) total.set(t, (total.get(t) ?? 0) + 1);
    return [...total].filter(([t, n]) => n > 1 || t === tag).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"));
  }, [games, tag]);
  const count = (id: string) => (id === "all" ? games.length : games.filter((g) => gameState(g) === id).length);
  // Com a vitrine à vista, os platinados não se repetem embaixo dela.
  const vitrine = filter === "all" && !tag && !q && view === "grid" && games.some((g) => gameState(g) === "completed");
  const list = vitrine ? shown.filter((g) => gameState(g) !== "completed") : shown;

  return (
    <>
      <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:items-center">
        <label className="relative col-span-2 sm:w-72 lg:w-80">
          <span className="sr-only">Buscar jogo</span>
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input type="search" value={query} placeholder="Buscar jogo" className="pl-10" onChange={(e) => setQuery(e.target.value)} />
        </label>
        {tags.length > 0 && (
          <Select aria-label="Filtrar por tag" wrap="col-span-2 sm:w-52" value={tag} onChange={(e) => set({ tag: e.target.value, ate: null })}>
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
            set({ ordem: value });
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
            onClick={() => set({ filtro: f.id, ate: null })}
            className="chip nums"
          >
            {f.label} <span className={filter === f.id ? "opacity-70" : "text-ink-3"}>{count(f.id)}</span>
          </button>
        ))}
      </div>

      {vitrine && <Platinums games={games} />}

      <div className={vitrine ? "mt-10" : "mt-6"}>
        {vitrine && list.length > 0 && <h2 className="display mb-4 text-xl">Outros jogos</h2>}
        {shown.length === 0 ? (
          <div className="py-10">
            <p>{q ? `Nenhum resultado para “${query.trim()}” neste filtro.` : "Nenhum jogo neste filtro."}</p>
            <Button className="mt-4" onClick={() => (setQuery(""), set({ filtro: null, tag: null, ver: null, ate: null }))}>
              Mostrar todos os jogos
            </Button>
          </div>
        ) : view === "grid" ? (
          <ul className="capas max-[430px]:[--n:2]">
            {list.slice(0, limit).map((g) => (
              <li key={g.appId} className="cartao">
                <GameCard game={g} tags />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="border-t border-line">
            {list.slice(0, limit).map((g) => (
              <li key={g.appId}>
                <GameRow game={g} />
              </li>
            ))}
          </ul>
        )}
        {list.length > limit && (
          <div className="mt-10 text-center">
            <Button onClick={() => set({ ate: String(limit + PAGE) })}>Mostrar mais {Math.min(PAGE, list.length - limit)}</Button>
          </div>
        )}
      </div>
    </>
  );
}
