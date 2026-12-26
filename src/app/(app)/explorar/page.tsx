import type { Metadata } from "next";
import Link from "next/link";
import { GameCover, WideCover } from "@/components/art";
import { CineFrame } from "@/components/cine/cards";
import { CategoryChips } from "@/components/category-chips";
import { HoverLink } from "@/components/hover-link";
import { PageHeader } from "@/components/page";
import { StoreSearch } from "@/components/store-search";
import { CATALOG } from "@/lib/catalog";
import { plural } from "@/lib/format";
import { allow } from "@/lib/limits";
import { gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import { requireRepo } from "@/lib/session";
import { readSkin } from "@/lib/skin";
import { searchStore } from "@/lib/steam/api";
import { matches } from "@/lib/text";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Explorar jogos" };

/** Quantas capas cada categoria leva antes do "Ver todos": o que cabe em uma fileira da tela mais larga. A primeira leva duas. O CSS corta na última fileira inteira. */
const preview = (i: number) => (i === 0 ? 22 : 11);

function Grid({ games, owned, covers }: { games: readonly (readonly [number, string])[]; owned: Map<number, Game>; covers: Map<number, string> }) {
  return (
    <ul className="capas">
      {games.map(([appId, name]) => {
        const mine = owned.get(appId);
        return (
          <li key={appId} className="cartao">
            <HoverLink href={mine ? gameHref(appId) : `/explorar/${appId}`} data-jogo className="group block">
              <span className="salta">
              <GameCover game={{ appId, name, coverUrl: mine?.coverUrl ?? covers.get(appId) ?? null, headerUrl: mine?.headerUrl ?? null }} className="transition-[filter] duration-200 group-hover:brightness-110" />
              </span>
              <span className="legenda">
              <span className="mt-2 block">
                <span className="line-clamp-2 text-sm font-medium leading-snug">{name}</span>
              </span>
              {mine && <span className="nums mt-1 block text-xs text-blue-ink">{mine.total > 0 ? `Na biblioteca, ${percent(mine.unlocked, mine.total)}%` : "Na biblioteca"}</span>}
              </span>
            </HoverLink>
          </li>
        );
      })}
    </ul>
  );
}

/** Vapor: capa deitada, nome e, para os jogos da pessoa, o progresso. */
function DeskStore({ games, owned }: { games: readonly (readonly [number, string])[]; owned: Map<number, Game> }) {
  return (
    <ul className="desk-grid">
      {games.map(([appId, name]) => {
        const mine = owned.get(appId);
        return (
          <li key={appId} className="min-w-0">
            <HoverLink href={mine ? gameHref(appId) : `/explorar/${appId}`} className="desk-card flex h-full min-w-0 flex-col">
              <WideCover game={{ appId, name, headerUrl: mine?.headerUrl ?? null }} />
              <span className="block px-3 py-2.5">
                <span className="block truncate text-base font-semibold" title={name}>
                  {name}
                </span>
                <span className={cn("nums mt-0.5 block truncate text-xs", mine ? (gameState(mine) === "completed" ? "text-done" : "text-blue-ink") : "text-ink-3")}>
                  {mine ? (mine.total > 0 ? `Na biblioteca, ${percent(mine.unlocked, mine.total)}%` : "Na biblioteca") : "Fora da biblioteca"}
                </span>
              </span>
            </HoverLink>
          </li>
        );
      })}
    </ul>
  );
}

/** Estação: a capa da loja é o cartão, com o nome sobre ela. */
function CineStore({ games, owned }: { games: readonly (readonly [number, string])[]; owned: Map<number, Game> }) {
  return (
    <ul className="cine-grade">
      {games.map(([appId, name]) => {
        const mine = owned.get(appId);
        const done = mine && gameState(mine) === "completed";
        return (
          <li key={appId} className="min-w-0">
            <HoverLink href={mine ? gameHref(appId) : `/explorar/${appId}`} data-jogo="cine" data-acende className="cine-cartao block">
              <span className="salta">
                <CineFrame>
                  <WideCover game={{ appId, name, headerUrl: mine?.headerUrl ?? null }} />
                  <span className="cine-legenda">
                    <span className="cine-nome">{name}</span>
                    {mine && <span className={cn("nums mt-1 block truncate text-xs", done ? "text-done" : "text-blue-ink")}>{mine.total > 0 ? `Na biblioteca, ${percent(mine.unlocked, mine.total)}%` : "Na biblioteca"}</span>}
                  </span>
                </CineFrame>
              </span>
            </HoverLink>
          </li>
        );
      })}
    </ul>
  );
}

export default async function ExplorePage({ searchParams }: PageProps<"/explorar">) {
  const repo = await requireRepo();
  const query = await searchParams;
  const term = String(query.q ?? "").trim().slice(0, 80);
  const category = CATALOG.find((c) => c.slug === query.categoria);
  const owned = new Map((await repo.games()).map((g) => [g.appId, g]));

  let results: [number, string][] = [];
  let partial = false;
  if (term) {
    const local = [...[...owned.values()].map((g): [number, string] => [g.appId, g.name]), ...CATALOG.flatMap((s) => s.games)].filter(([, name]) => matches(name, term));
    const { id } = await repo.profile();
    const remote =
      repo.mode === "steam" && (await allow("busca", id, 150, 600))
        ? await searchStore(term).then(
            (r) => r.map((g): [number, string] => [g.appId, g.name]),
            () => null,
          )
        : null;
    partial = remote === null;
    results = [...new Map([...local, ...(remote ?? [])]).entries()].slice(0, 60);
  }

  const skin = await readSkin();
  const desk = skin === "vapor";
  const cine = skin === "estacao";
  const lists = category ? [category.games] : CATALOG.map((s, i) => s.games.slice(0, preview(i)));
  const covers = await repo.covers([...new Set((term ? results : lists.flat()).map(([id]) => id))].filter((id) => !owned.has(id)));

  return (
    <>
      <PageHeader title="Explorar" />
      {!desk && <StoreSearch term={term} />}

      {term ? (
        <section className="mt-10" aria-live="polite">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="display text-xl">{results.length ? `${plural(results.length, "resultado", "resultados")} para “${term}”` : `Nenhum resultado para “${term}”`}</h2>
            <Link href="/explorar" className="-my-2.5 py-2.5 text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
              Limpar
            </Link>
          </div>
          {partial && (
            <p className="mb-6 text-sm text-ink-2">
              {repo.mode === "demo" ? "Na demonstração, a busca inclui somente os destaques." : "A busca da Steam está indisponível. Exibindo seus jogos e os destaques."}
            </p>
          )}
          {results.length > 0 ? (desk ? <DeskStore games={results} owned={owned} /> : cine ? <CineStore games={results} owned={owned} /> : <Grid games={results} owned={owned} covers={covers} />) : <p className="text-ink-2">Tente usar apenas parte do nome.</p>}
        </section>
      ) : (
        <>
          <CategoryChips items={[{ slug: "", name: "Todos" }, ...CATALOG.map(({ slug, name }) => ({ slug, name }))]} active={category?.slug ?? ""} />
          {(category ? [category] : CATALOG).map((s, i) => (
            <section key={s.slug} className={desk ? "mt-6" : "mt-10"}>
              <div className={cn("flex items-baseline justify-between gap-4", desk ? "mb-3" : "mb-4")}>
                <h2 className="display text-xl">{s.name}</h2>
                {!category && s.games.length > 6 && (
                  <Link href={`/explorar?categoria=${s.slug}`} className="shrink-0 -my-2.5 py-2.5 text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
                    Ver todos ({s.games.length})
                  </Link>
                )}
              </div>
              {desk ? (
                <div className={category ? undefined : i === 0 ? "desk-previa dupla" : "desk-previa"}>
                  <DeskStore games={lists[i]} owned={owned} />
                </div>
              ) : cine ? (
                <div className={category ? undefined : i === 0 ? "cine-previa dupla" : "cine-previa"}>
                  <CineStore games={lists[i]} owned={owned} />
                </div>
              ) : (
                <div className={category ? undefined : i === 0 ? "previa dupla" : "previa"}>
                  <Grid games={lists[i]} owned={owned} covers={covers} />
                </div>
              )}
            </section>
          ))}
        </>
      )}
    </>
  );
}
