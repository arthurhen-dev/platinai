import Link from "next/link";
import { notFound } from "next/navigation";
import { AchievementList } from "@/components/achievement-list";
import { GameCover } from "@/components/art";
import { GameRoteiro } from "@/components/game-roteiro";
import { OverlayTabs } from "@/components/overlay-shell";
import { SyncButton } from "@/components/sync";
import { Button } from "@/components/ui/button";
import { dateTime, hours, plural } from "@/lib/format";
import { gameState } from "@/lib/progress";
import { requireRepo } from "@/lib/session";
import type { Game } from "@/lib/types";

export default async function OverlayGame({ params, searchParams }: PageProps<"/overlay/[appId]">) {
  const { appId } = await params;
  if (!/^\d{1,10}$/.test(appId)) notFound();
  const repo = await requireRepo();
  const game = await repo.game(Number(appId));
  if (!game) {
    return (
      <>
        <h1 className="display text-xl">Jogo não encontrado</h1>
        <p className="mb-6 mt-1 max-w-[60ch] text-ink-2">O jogo pode ser recente ou da biblioteca da família. Atualize os jogos e tente novamente.</p>
        <SyncButton />
      </>
    );
  }
  const [achievements, query] = await Promise.all([repo.achievements(game.appId), searchParams]);
  if (gameState(game) === "unavailable") return <p className="text-ink-2">Este jogo não tem conquistas na Steam.</p>;
  if (achievements.length === 0) {
    return (
      <>
        <p className="mb-4 text-ink-2">Conquistas não carregadas.</p>
        <SyncButton appId={game.appId} />
      </>
    );
  }
  const asked = ["faltam", "roteiro"].find((t) => t === query.aba);
  const done = gameState(game) === "completed";
  if (done && !asked) return <Done game={game} />;
  const tab = asked ?? "roteiro";
  return (
    <>
      <OverlayTabs appId={game.appId} current={tab} done={done} />
      {tab === "roteiro" && <GameRoteiro repo={repo} game={game} achievements={achievements} base="/overlay" />}
      {tab === "faltam" && (
        <AchievementList achievements={achievements} gameName={game.name} base="/overlay" dense active={game.activeApiName} />
      )}
    </>
  );
}

/** Nada falta: em vez de listas vazias, a platina. */
function Done({ game }: { game: Game }) {
  return (
    <div className="grid min-h-full place-content-center justify-items-center py-6 text-center">
      <span className="metal w-32 rounded-md p-1">
        <GameCover game={game} />
      </span>
      <h2 className="display mt-6 text-3xl">Platinado</h2>
      <p className="nums mt-2 max-w-[44ch] text-ink-2">
        {plural(game.total, "conquista", "conquistas")}
        {game.playtimeMinutes > 0 && ` em ${hours(game.playtimeMinutes)}`}
        {game.completedAt && <span className="block">Platinado em {dateTime(game.completedAt)}</span>}
      </p>
      <Button asChild className="mt-6">
        <Link href={`/overlay/${game.appId}?aba=faltam`}>Ver conquistas</Link>
      </Button>
    </div>
  );
}
