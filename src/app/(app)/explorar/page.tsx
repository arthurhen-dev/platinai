import type { Metadata } from "next";
import { Search } from "lucide-react";
import Link from "next/link";
import { GameCover } from "@/components/art";
import { HoverLink } from "@/components/hover-link";
import { PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { CATALOG } from "@/lib/catalog";
import { plural } from "@/lib/format";
import { allow } from "@/lib/limits";
import { gameHref } from "@/lib/links";
import { percent } from "@/lib/progress";
import { requireRepo } from "@/lib/session";
import { searchStore } from "@/lib/steam/api";
import { matches } from "@/lib/text";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Explorar jogos" };

/** Quantas capas cada categoria mostra antes do "Ver os…". A primeira lista, dos mais jogados, mostra o dobro. */
const preview = (i: number) => (i === 0 ? 12 : 6);

function Grid({ games, owned, covers }: { games: readonly (readonly [number, string])[]; owned: Map<number, Game>; covers: Map<number, string> }) {
  return (
    <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
      {games.map(([appId, name]) => {
        const mine = owned.get(appId);
        return (
          <li key={appId}>
            <HoverLink href={mine ? gameHref(appId) : `/explorar/${appId}`} className="group block">
              <GameCover game={{ appId, name, coverUrl: mine?.coverUrl ?? covers.get(appId) ?? null, headerUrl: mine?.headerUrl ?? null }} className="transition-[filter] duration-200 group-hover:brightness-110" />
              <span className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug">{name}</span>
              {mine && <span className="nums block text-[0.8125rem] text-blue-ink">{mine.total > 0 ? `Na biblioteca, ${percent(mine.unlocked, mine.total)}%` : "Na biblioteca"}</span>}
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
      repo.mode === "steam" && (await allow("busca", id, 60, 600))
        ? await searchStore(term).then(
            (r) => r.map((g): [number, string] => [g.appId, g.name]),
            () => null,
          )
        : null;
    partial = remote === null;
    results = [...new Map([...local, ...(remote ?? [])]).entries()].slice(0, 60);
  }

  const lists = category ? [category.games] : CATALOG.map((s, i) => s.games.slice(0, preview(i)));
  const covers = await repo.covers([...new Set((term ? results : lists.flat()).map(([id]) => id))].filter((id) => !owned.has(id)));

  return (
    <>
      <PageHeader title="Explorar" />
      <form action="/explorar" role="search" className="flex max-w-xl gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Buscar na Steam inteira</span>
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <Input key={term} type="search" name="q" defaultValue={term} maxLength={80} placeholder="Buscar jogo na Steam" className="h-11 pl-10" enterKeyHint="search" />
        </label>
        <Button type="submit" variant="primary" className="h-11">
          Buscar
        </Button>
      </form>

      {term ? (
        <section className="mt-8" aria-live="polite">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="display text-lg">{results.length ? `${plural(results.length, "jogo", "jogos")} com “${term}”` : `Nenhum jogo com “${term}”`}</h2>
            <Link href="/explorar" className="-my-2.5 py-2.5 text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
              Limpar
            </Link>
          </div>
          {partial && (
            <p className="mb-5 text-sm text-ink-2">
              {repo.mode === "demo" ? "Na demonstração, a busca olha só os jogos em destaque." : "A busca da Steam não respondeu. Aqui estão só os seus jogos e os destaques."}
            </p>
          )}
          {results.length > 0 ? <Grid games={results} owned={owned} covers={covers} /> : <p className="text-ink-2">Tente só uma palavra do nome.</p>}
        </section>
      ) : (
        <>
          <nav aria-label="Categorias" className="scroll-hide -mx-4 mt-6 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {[{ slug: "", name: "Todos" }, ...CATALOG].map((s) => {
              const on = (category?.slug ?? "") === s.slug;
              return (
                <Link
                  key={s.slug}
                  href={s.slug ? `/explorar?categoria=${s.slug}` : "/explorar"}
                  aria-current={on ? "page" : undefined}
                  className={cn("flex h-10 shrink-0 items-center rounded-control px-3.5 text-sm", on ? "bg-cta font-medium text-on-cta" : "text-ink-2 hover:bg-raise hover:text-ink")}
                >
                  {s.name}
                </Link>
              );
            })}
          </nav>
          {(category ? [category] : CATALOG).map((s, i) => (
            <section key={s.slug} className="mt-10">
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <h2 className="display text-lg">{s.name}</h2>
                {!category && s.games.length > preview(i) && (
                  <Link href={`/explorar?categoria=${s.slug}`} className="shrink-0 -my-2.5 py-2.5 text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
                    Ver os {s.games.length}
                  </Link>
                )}
              </div>
              <Grid games={lists[i]} owned={owned} covers={covers} />
            </section>
          ))}
        </>
      )}
    </>
  );
}
