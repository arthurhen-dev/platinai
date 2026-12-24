import { cookies } from "next/headers";
import { Celebration } from "@/components/celebration";
import { Shell } from "@/components/console/shell";
import { DemoBanner } from "@/components/demo-banner";
import { SyncProvider } from "@/components/sync";
import { WhatsNew } from "@/components/whats-new";
import { PAD_COOKIE, parsePad } from "@/lib/controle";
import { localMode } from "@/lib/env";
import { plural } from "@/lib/format";
import { gameState } from "@/lib/progress";
import { requireRepo } from "@/lib/session";
import { unfinished } from "@/lib/progress";
import { parseTheme, skinOf, THEME_COOKIE } from "@/lib/theme";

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
  const party = prefs.celebrations ? completed.find((g) => !g.celebratedAt) : undefined;

  return (
    <SyncProvider mode={repo.mode} auto={auto}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-done focus:px-4 focus:py-2 focus:text-bg">
        Pular para o conteúdo
      </a>
      {repo.mode === "demo" && <DemoBanner />}
      <Shell skin={skin} me={me} pad={parsePad(store.get(PAD_COOKIE)?.value)}>
        {children}
      </Shell>
      <WhatsNew />
      {party && <Celebration key={party.appId} game={party} />}
    </SyncProvider>
  );
}
