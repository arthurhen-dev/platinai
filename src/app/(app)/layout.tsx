import { cookies } from "next/headers";
import { Celebration } from "@/components/celebration";
import { Shell } from "@/components/console/shell";
import type { DeskData } from "@/components/desk/frame";
import { DemoBanner } from "@/components/demo-banner";
import { SavedScenes } from "@/components/fundos";
import { SyncProvider } from "@/components/sync";
import { WhatsNew } from "@/components/whats-new";
import { parseScreen, SCREEN_COOKIE } from "@/lib/cena";
import { PAD_COOKIE, parsePad } from "@/lib/controle";
import { localMode } from "@/lib/env";
import { plural } from "@/lib/format";
import { requireRepo } from "@/lib/session";
import { gameState, overview, percent, sortGames, unfinished } from "@/lib/progress";
import type { Repo } from "@/lib/repo";
import type { Game } from "@/lib/types";
import { parseTheme, SIDE_COOKIE, skinOf, THEME_COOKIE } from "@/lib/theme";
import { inWindow } from "@/lib/window";

const DAY = 86_400_000;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const repo = await requireRepo();
  const [profile, prefs, games] = await Promise.all([repo.profile(), repo.preferences(), repo.games()]);
  const completed = games.filter((g) => gameState(g) === "completed");
  const me = {
    name: profile.name,
    avatarUrl: profile.avatarUrl,
    local: localMode() !== null,
    detail: repo.mode === "demo" ? "Demonstração" : plural(completed.length, "platina", "platinas"),
  };
  const never = !profile.librarySyncedAt;
  // eslint-disable-next-line react-hooks/purity -- componente de servidor: roda uma vez por requisição
  const old = !never && Date.now() - Date.parse(profile.librarySyncedAt!) > DAY;
  const interrupted = games.some((g) => g.achStatus === "pending");
  const auto = repo.mode === "steam" && profile.libraryPublic !== false && (never || interrupted || (localMode() !== null && unfinished(profile)) || games.some((g) => g.wideUrl === null) || (prefs.autoSync && old));
  const store = await cookies();
  const skin = skinOf(parseTheme(store.get(THEME_COOKIE)?.value));
  const desk = skin === "vapor" ? await deskData(repo, games, store.get(SIDE_COOKIE)?.value === "curta") : null;
  const party = prefs.celebrations ? completed.find((g) => !g.celebratedAt) : undefined;

  // O Vapor não tem imagem de fundo: guardar todas gastaria disco e internet à toa.
  const inside = skin !== "vapor" && localMode() !== null && (await inWindow());
  const arts = `${games.length}/${games.filter((g) => g.wideUrl !== null).length}`;

  return (
    <SyncProvider mode={repo.mode} auto={auto}>
      <SavedScenes inside={inside} initial={parseScreen(store.get(SCREEN_COOKIE)?.value)} mark={arts}>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-done focus:px-4 focus:py-2 focus:text-bg">
          Pular para o conteúdo
        </a>
        {repo.mode === "demo" && <DemoBanner />}
        <Shell skin={skin} me={me} desk={desk} pad={parsePad(store.get(PAD_COOKIE)?.value)}>
          {children}
        </Shell>
        <WhatsNew />
        {party && <Celebration key={party.appId} game={party} />}
      </SavedScenes>
    </SyncProvider>
  );
}

/** Menu lateral, busca e notificações do tema Vapor. */
async function deskData(repo: Repo, games: Game[], compact: boolean): Promise<DeskData> {
  const [journey, unlocks] = await Promise.all([repo.journey(), repo.recentUnlocks(12)]);
  const { count } = overview(games);
  const slim = (g: Game) => ({ appId: g.appId, name: g.name, percent: g.total > 0 ? percent(g.unlocked, g.total) : null });
  return {
    compact,
    games: games.map(slim),
    recent: sortGames(games, "recent").filter((g) => g.lastPlayedAt).slice(0, 8).map((g) => ({ ...slim(g), headerUrl: g.headerUrl })),
    counts: { games: games.length, list: journey.filter((j) => !j.archivedAt).length, platinums: count.completed, started: count.in_progress, untouched: count.not_started },
    unlocks: unlocks.map(({ appId, apiName, name, iconUrl, gameName, unlockedAt }) => ({ appId, apiName, name, iconUrl, gameName, unlockedAt })),
  };
}
