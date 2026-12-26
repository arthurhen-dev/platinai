import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { AchievementIcon } from "@/components/art";
import { CineGrid } from "@/components/cine/cards";
import { ConsoleHome, type ConsoleItem } from "@/components/console/home";
import { DeskHome } from "@/components/desk/home";
import { GameCard } from "@/components/game-card";
import { Warning } from "@/components/guides";
import { Notice } from "@/components/notice";
import { NowPlaying } from "@/components/now-playing";
import { Empty, Section } from "@/components/page";
import { OverlayTip } from "@/components/overlay-tip";
import { PrivacyNotice } from "@/components/privacy-notice";
import { EmptyLibrary, SyncButton } from "@/components/sync";
import { Button } from "@/components/ui/button";
import { dateTime, plural, rarity } from "@/lib/format";
import { achievementHref } from "@/lib/links";
import { toPlaying } from "@/lib/playing";
import { gameState, overview, shelves, sortGames } from "@/lib/progress";
import { requireRepo } from "@/lib/session";
import { readSkin } from "@/lib/skin";
import type { Game } from "@/lib/types";
import { inWindow } from "@/lib/window";

export const metadata: Metadata = { title: "Início" };

const more = "-my-2.5 shrink-0 py-2.5 text-sm text-ink-2 underline underline-offset-4 hover:text-ink";

/** O que fazer agora. Os números e gráficos ficam em Estatísticas. */
export default async function DashboardPage({ searchParams }: PageProps<"/painel">) {
  const repo = await requireRepo();
  const skin = await readSkin();
  const desk = skin === "vapor";
  const [profile, games, journey, recent, query] = await Promise.all([repo.profile(), repo.games(), repo.journey(), repo.recentUnlocks(desk ? 8 : 4), searchParams]);
  const wanted = journey.filter((j) => !j.archivedAt).flatMap((j) => games.find((g) => g.appId === j.appId && gameState(g) !== "completed") ?? []);
  const { current, closest, short } = shelves(games, wanted.map((g) => g.appId));
  const [missable, last] = await Promise.all([
    repo.missableAlerts([...new Set([...wanted.map((g) => g.appId), ...(current ? [current.appId] : [])])]),
    current && Promise.all([repo.achievements(current.appId), repo.platinumGuide(current.appId)]).then((r) => toPlaying(current, ...r)),
  ]);
  const o = overview(games);
  const reading = games.length > 0 && o.completable === 0 && o.count.unread > 0;

  if (desk && games.length > 0) {
    return (
      <>
        <Notice query={query} />
        {query.conectada === "1" && <OverlayTip />}
        {profile.libraryPublic === false && <PrivacyNotice className="mb-4" />}
        <DeskHome games={games} wanted={wanted} recent={recent} missable={missable} inside={await inWindow()} />
      </>
    );
  }

  // Cada tema tem o seu Início na tela grande. No celular, e enquanto não há jogos, vale o de baixo.
  const Shelf = skin === "estacao" ? CineShelf : CoverShelf;
  const items = consoleItems(games, current, closest, wanted, short, skin === "esmeralda" ? Infinity : 24);

  return (
    <>
      {items.length > 0 && <ConsoleHome skin={skin} items={items} />}
      <div className={desk ? undefined : items.length > 0 ? "lg:hidden" : "mx-auto max-w-[80rem] lg:px-12 lg:pb-40 lg:pt-[calc(6.5rem+var(--head)+var(--top))]"}>
      <Notice query={query} />
      {query.conectada === "1" && <OverlayTip />}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={profile.name} url={profile.avatarUrl} className="size-14 text-xl" />
          <div className="min-w-0">
            <h1 className="display truncate text-2xl">{profile.name}</h1>
            <p className="nums text-sm text-ink-2">
              {plural(o.games, "jogo", "jogos")} na Steam
              {o.count.completed > 0 && `, ${plural(o.count.completed, "platinado", "platinados")}`}
            </p>
          </div>
        </div>
        {games.length > 0 && (
          <span className="hidden lg:block">
            <SyncButton />
          </span>
        )}
      </header>

      {profile.libraryPublic === false && <PrivacyNotice className="mt-6" />}
      <NowPlaying last={last} />

      {games.length === 0 ? (
        profile.libraryPublic !== false && (
          <div className="mt-10">
            <EmptyLibrary />
          </div>
        )
      ) : reading ? (
        <Section title="Seus jogos">
          <Shelf games={items.slice(0, 12).map((i) => i.game)} />
        </Section>
      ) : (
        <>
          {closest.length > 0 && (
            <Section title="Quase lá" action={<Link href="/biblioteca?ver=quase-la" className={more}>Ver todos</Link>}>
              <Shelf games={closest} />
            </Section>
          )}
          <Section title="Lista" action={wanted.length > 0 && <Link href="/jornada" className={more}>Ver todos</Link>}>
            {wanted.length ? (
              <Shelf games={wanted.slice(0, 6)} />
            ) : (
              <Empty
                title="Sua lista está vazia"
                action={
                  <Button asChild>
                    <Link href="/biblioteca">Abrir Biblioteca</Link>
                  </Button>
                }
              >
                Selecione “Quero platinar” em um jogo para adicioná-lo.
              </Empty>
            )}
          </Section>
          {closest.length < 3 && short.length > 0 && (
            <Section title="Poucas conquistas">
              <Shelf games={short} />
            </Section>
          )}
          <div>
            {missable.length > 0 && (
              <Section title="Perdíveis">
                <div className="grid gap-2">
                  {missable.slice(0, 4).map((m) => (
                    <Link key={m.appId + m.apiName} href={achievementHref(m.appId, m.apiName)} className="block rounded-md hover:brightness-125">
                      <Warning>
                        <span className="font-medium">{m.name}</span>, em {m.gameName}
                      </Warning>
                    </Link>
                  ))}
                </div>
              </Section>
            )}
            {recent.length > 0 && (
              <Section title="Últimas conquistas" action={<Link href="/estatisticas" className={more}>Ver estatísticas</Link>}>
                <UnlockList items={recent} />
              </Section>
            )}
          </div>
        </>
      )}
      </div>
    </>
  );
}

/** Uma fila só, sem repetir: o jogo do momento, os quase prontos, a lista e os jogados há pouco. */
function consoleItems(games: Game[], current: Game | null, closest: Game[], wanted: Game[], short: Game[], limit: number): ConsoleItem[] {
  const seen = new Set<number>();
  // Um jogo cujas conquistas ainda não chegaram já pode aparecer: a pessoa não espera por elas.
  const ready = sortGames(games, "recent").filter((g) => gameState(g) !== "unavailable");
  const recent = ready.filter((g) => g.lastPlayedAt || g.playtimeMinutes > 0);
  return [
    ...(current ? [{ game: current, why: "Agora" }] : []),
    ...closest.map((game) => ({ game, why: "Quase lá" })),
    ...wanted.map((game) => ({ game, why: "Sua lista" })),
    ...(recent.length ? recent : ready).slice(0, limit).map((game) => ({ game, why: gameState(game) === "completed" ? "Platinados" : "Recentes" })),
    ...short.map((game) => ({ game, why: "Poucas conquistas" })),
  ].filter(({ game }) => !seen.has(game.appId) && seen.add(game.appId));
}

function CineShelf({ games }: { games: Game[] }) {
  return (
    <div className="cine-solo">
      <CineGrid games={games} left />
    </div>
  );
}

function CoverShelf({ games }: { games: Game[] }) {
  return (
    <ul className="capas">
      {games.map((g) => (
        <li key={g.appId} className="cartao">
          <GameCard game={g} left />
        </li>
      ))}
    </ul>
  );
}

function UnlockList({ items }: { items: { appId: number; apiName: string; name: string; iconUrl: string | null; percent: number | null; gameName: string; unlockedAt?: string | null }[] }) {
  return (
    <ul>
      {items.map((u) => (
        <li key={`${u.appId}/${u.apiName}`}>
          <Link href={achievementHref(u.appId, u.apiName)} className="flex items-center gap-3 border-b border-line py-3 hover:bg-panel">
            <AchievementIcon achievement={u} className="size-9" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{u.name}</span>
              <span className="block truncate text-xs text-ink-2">{u.gameName}</span>
            </span>
            <span className="nums text-right text-xs text-ink-3">{u.unlockedAt ? dateTime(u.unlockedAt) : u.percent !== null ? `${rarity(u.percent)} dos jogadores` : ""}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
