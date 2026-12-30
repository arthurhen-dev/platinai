"use client";

import { ArrowDown, ArrowUp, LayoutGrid, List, Search } from "lucide-react";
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
import { CineGrid } from "./cine/cards";
import { COLUMNS, DeskGrid, DeskRow } from "./desk/cards";
import { GameCard, GameRow } from "./game-card";
import { Medal } from "./medal";
import { useSkin } from "./skin";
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
    <section className="showcase mt-8 rounded-lg px-4 pb-6 pt-5 sm:px-6" aria-labelledby="platinados">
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
                <span className="mt-3 block truncate text-sm font-semibold">{g.name}</span>
                <span className="nums mt-0.5 block text-xs text-ink-2">{plural(g.total, "conquista", "conquistas")}</span>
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
  const skin = useSkin();
  const desk = skin === "vapor";
  const cine = skin === "estacao";
  const closest = params.get("ver") === "quase-la";
  const tag = params.get("tag") ?? "";
  const filter = [...FILTERS.map((f) => f.id), "unread" as const].find((id) => id === params.get("filtro")) ?? (closest ? "in_progress" : "all");
  const sort = SORTS.find((s) => s.id === params.get("ordem"))?.id ?? (closest ? "percent_desc" : savedSort);
  const limit = Math.max(PAGE, Number(params.get("ate")) || 0);
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useUrlText("busca", { ate: null });
  const q = useDeferredValue(query.trim());

  const missing = games.filter((g) => gameState(g) === "unread");
  const unread = missing.length;
  // Com a leitura terminada, o que sobrou não está carregando.
  const waiting = missing.some((g) => g.achStatus === "pending");
  const filters = unread ? [...FILTERS, { id: "unread" as const, label: waiting ? "Carregando" : "Não carregados" }] : FILTERS;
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

  const order = (value: LibrarySort) => {
    set({ ordem: value });
    void savePreferences({ librarySort: value });
  };
  const show = (v: LibraryView) => {
    setView(v);
    void savePreferences({ libraryView: v });
  };
  const reset = () => {
    setQuery("");
    set({ filtro: null, tag: null, ver: null, ate: null });
  };
  const chips = filters
    .filter((f) => f.id === "all" || f.id === filter || count(f.id) > 0)
    .map((f) => (
      <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => set({ filtro: f.id, ate: null })} className="chip nums">
        {f.label} <span className={filter === f.id ? "opacity-70" : "text-ink-3"}>{count(f.id)}</span>
      </button>
    ));
  const byTag = (wrap: string) =>
    tags.length > 0 && (
      <Select aria-label="Filtrar por tag" wrap={wrap} value={tag} onChange={(e) => set({ tag: e.target.value, ate: null })}>
        <option value="">Todas as tags</option>
        {tags.map(([t, n]) => (
          <option key={t} value={t}>
            {t} ({n})
          </option>
        ))}
      </Select>
    );
  const bySort = (wrap: string) => (
    <Select aria-label="Ordenar por" wrap={wrap} value={sort} onChange={(e) => order(e.target.value as LibrarySort)}>
      {SORTS.map((s) => (
        <option key={s.id} value={s.id}>
          {s.label}
        </option>
      ))}
    </Select>
  );
  const views = (
    <div className={cn("flex rounded-control border border-edge p-[3px] pointer-coarse:h-11", desk ? "h-9" : "h-10")} role="group" aria-label="Visualização">
      {(["grid", "list"] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          aria-label={v === "grid" ? "Capas" : "Lista"}
          title={v === "grid" ? "Capas" : "Lista"}
          onClick={() => show(v)}
          className={cn("grid aspect-square h-full place-items-center rounded-[calc(var(--radius-control)-3px)] transition-colors", view === v ? "bg-raise text-ink" : "text-ink-3 hover:text-ink")}
        >
          {v === "grid" ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
        </button>
      ))}
    </div>
  );
  const nothing = (
    <div className="py-10">
      <p>{q ? `Nenhum resultado para “${query.trim()}” neste filtro.` : "Nenhum jogo neste filtro."}</p>
      <Button className="mt-4" onClick={reset}>
        Mostrar todos os jogos
      </Button>
    </div>
  );
  const further = list.length > limit && (
    <div className="mt-12 text-center">
      <Button onClick={() => set({ ate: String(limit + PAGE) })}>Mostrar mais {Math.min(PAGE, list.length - limit)}</Button>
    </div>
  );

  // Vapor: a busca é a da barra superior, e filtros e ordem ficam juntos em um painel.
  if (desk) {
    const done = shown.filter((g) => gameState(g) === "completed");
    return (
      <>
        <div className="desk-panel flex flex-wrap items-center gap-3 p-3">
          <div className="scroll-hide flex gap-2 max-sm:-mx-3 max-sm:overflow-x-auto max-sm:px-3 sm:flex-wrap" role="group" aria-label="Filtrar jogos">
            {chips}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 max-sm:w-full sm:ml-auto sm:flex">
            {byTag("max-sm:col-span-2 sm:w-44")}
            {bySort("sm:w-52")}
            {views}
          </div>
        </div>
        {shown.length === 0 ? (
          nothing
        ) : view === "grid" ? (
          <>
            {vitrine && (
              <Shelf title="Platinados" count={done.length} more={done.length > SHOWN ? "/concluidos" : undefined}>
                <DeskGrid games={done.slice(0, SHOWN)} />
              </Shelf>
            )}
            {list.length > 0 &&
              (vitrine ? (
                <Shelf title="Outros jogos" count={list.length}>
                  <DeskGrid games={list.slice(0, limit)} />
                </Shelf>
              ) : (
                <div className="mt-6">
                  <DeskGrid games={list.slice(0, limit)} />
                </div>
              ))}
          </>
        ) : (
          <div className="desk-panel mt-6">
            <TableHead sort={sort} order={order} />
            <ul>
              {list.slice(0, limit).map((g) => (
                <li key={g.appId} className="border-b border-line last:border-b-0">
                  <DeskRow game={g} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {further}
      </>
    );
  }

  return (
    <>
      <div className="grid grid-cols-[1fr_auto] gap-3 sm:flex sm:items-center">
        <label className="relative col-span-2 sm:w-72 lg:w-80">
          <span className="sr-only">Buscar jogo</span>
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input type="search" value={query} placeholder="Buscar jogo" className="pl-10" onChange={(e) => setQuery(e.target.value)} />
        </label>
        {byTag("col-span-2 sm:w-52")}
        {bySort("sm:ml-auto sm:w-56")}
        {views}
      </div>

      <div className="scroll-hide -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Filtrar jogos">
        {chips}
      </div>

      {vitrine &&
        (cine ? (
          <section className="cine-previa dupla mt-10" aria-labelledby="platinados">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 id="platinados" className="display text-xl">
                Platinados
              </h2>
              <Link href="/concluidos" className="-my-2.5 shrink-0 py-2.5 text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
                Ver todos ({count("completed")})
              </Link>
            </div>
            <CineGrid games={games.filter((g) => gameState(g) === "completed").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")).slice(0, SHOWN)} />
          </section>
        ) : (
          <Platinums games={games} />
        ))}

      <div className={vitrine ? "mt-12" : "mt-8"}>
        {vitrine && list.length > 0 && <h2 className="display mb-4 text-xl">Outros jogos</h2>}
        {shown.length === 0 ? (
          nothing
        ) : view === "grid" && cine ? (
          <CineGrid games={list.slice(0, limit)} />
        ) : view === "grid" ? (
          <ul className="capas max-[430px]:[--n:2]">
            {list.slice(0, limit).map((g) => (
              <li key={g.appId} className="cartao">
                <GameCard game={g} tags />
              </li>
            ))}
          </ul>
        ) : (
          <ul className={cine ? "cine-painel p-2" : "border-t border-line"}>
            {list.slice(0, limit).map((g) => (
              <li key={g.appId}>
                <GameRow game={g} wide={cine} />
              </li>
            ))}
          </ul>
        )}
        {further}
      </div>
    </>
  );
}

function Shelf({ title, count, more, children }: { title: string; count: number; more?: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 first-of-type:mt-6">
      <div className="mb-4 flex items-center gap-3">
        <h2 className="text-xl font-semibold">{title}</h2>
        <span className="nums text-sm text-ink-3">{count}</span>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        {more && (
          <Link href={more} className="text-sm text-ink-2 underline-offset-4 hover:text-ink hover:underline">
            Ver todos
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Cabeçalho da lista: cada coluna que dá para ordenar é um botão. */
function TableHead({ sort, order }: { sort: LibrarySort; order: (value: LibrarySort) => void }) {
  const by = (label: string, value: LibrarySort, className?: string, back?: LibrarySort) => {
    const on = sort === value || sort === back;
    const up = value === "name" ? sort === value : sort === back;
    return (
      <button type="button" aria-pressed={on} title={`Ordenar por ${label.toLowerCase()}`} onClick={() => order(sort === value && back ? back : value)} className={cn("flex h-full items-center gap-1 rounded-sm hover:text-ink", on && "text-ink", className)}>
        {label} {on && (up ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />)}
      </button>
    );
  };
  return (
    <div className={cn(COLUMNS, "h-9 border-b border-line bg-bar px-3 text-xs font-medium text-ink-3")}>
      <span className="col-span-2">{by("Nome", "name", "")}</span>
      <span className="max-xl:hidden">Status</span>
      <span className="max-md:hidden">{by("Última sessão", "recent")}</span>
      <span className="max-md:hidden">{by("Tempo", "playtime", "ml-auto")}</span>
      <span className="max-md:hidden">Conquistas</span>
      <span>{by("%", "percent_desc", "ml-auto", "percent_asc")}</span>
    </div>
  );
}
