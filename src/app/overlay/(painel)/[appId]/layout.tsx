import { notFound } from "next/navigation";
import { GameCover } from "@/components/art";
import { stateText } from "@/components/game-card";
import { Celebration } from "@/components/celebration";
import { MissingList, SessionPanel } from "@/components/overlay-game";
import { ProgressBar } from "@/components/progress-bar";
import { ReadNow, SyncButton } from "@/components/sync";
import { TranslateNow } from "@/components/translate-now";
import { buildActivity } from "@/lib/activity";
import { gameState, percent } from "@/lib/progress";
import { nextSteps } from "@/lib/roadmap";
import { requireRepo } from "@/lib/session";

/** As laterais ficam paradas enquanto o centro troca entre guia, roteiro e detalhe da conquista. */
export default async function OverlayGameLayout({ children, params }: LayoutProps<"/overlay/[appId]">) {
  const { appId } = await params;
  if (!/^\d{1,10}$/.test(appId)) notFound();
  const repo = await requireRepo();
  const game = await repo.game(Number(appId));
  if (!game) return <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>;
  const now = new Date();
  const since = new Date(now.getTime() - 8 * 86_400_000).toISOString();
  const [achievements, sessions, prefs, guide] = await Promise.all([repo.achievements(game.appId), repo.playSessions(since), repo.preferences(), repo.platinumGuide(game.appId)]);
  const done = achievements.filter((a) => a.unlocked).sort((a, b) => (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""));
  const week = buildActivity({
    now,
    sessions: sessions.filter((s) => s.appId === game.appId),
    unlocks: done.flatMap((a) => (a.unlockedAt && a.unlockedAt > since ? [a.unlockedAt] : [])),
  }).week;
  const missing = nextSteps(achievements, 1000, game.activeApiName, guide);
  const party = prefs.celebrations && gameState(game) === "completed" && !game.celebratedAt;
  return (
    <>
      {party && <Celebration game={game} overlay />}
      {(game.provisional || (achievements.length === 0 && game.achStatus === "pending")) && <ReadNow appId={game.appId} />}
      {achievements.some((a) => a.untranslated) && <TranslateNow appId={game.appId} />}
      <header className="flex shrink-0 items-center gap-4 border-b border-line px-4 py-3">
        <GameCover game={game} small className="hidden w-10 shrink-0 sm:block" />
        <div className="min-w-0 flex-1">
          <h1 className="display truncate text-xl">{game.name}</h1>
          {gameState(game) === "unavailable" ? (
            <p className="text-sm text-ink-2">Sem conquistas na Steam</p>
          ) : (
            <p className="nums text-sm text-ink-2">
              {game.total > 0 ? `${game.unlocked} de ${game.total} conquistas` : stateText(game)}
            </p>
          )}
        </div>
        {game.total > 0 && (
          <div className="hidden w-64 items-center gap-3 sm:flex">
            <ProgressBar unlocked={game.unlocked} total={game.total} label="Progresso nas conquistas" className="h-2" />
            <span className="display nums shrink-0 text-2xl">{percent(game.unlocked, game.total)}%</span>
          </div>
        )}
        {gameState(game) !== "unavailable" && <SyncButton appId={game.appId} compact />}
      </header>
      <div className="flex min-h-0 flex-1">
        {missing.length > 0 && (
          <MissingList
            appId={game.appId}
            items={missing.map((a) => ({
              apiName: a.apiName,
              name: a.name,
              iconUrl: a.iconUrl,
              iconGrayUrl: a.iconGrayUrl,
              percent: a.percent,
              missable: a.missable === true,
              active: a.apiName === game.activeApiName,
            }))}
          />
        )}
        <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</main>
        <SessionPanel
          appId={game.appId}
          playtimeMinutes={game.playtimeMinutes}
          weekMinutes={week.minutes ?? 0}
          weekUnlocks={week.achievements}
          latest={done.slice(0, 5).map((a) => ({ apiName: a.apiName, name: a.name, iconUrl: a.iconUrl }))}
        />
      </div>
    </>
  );
}
