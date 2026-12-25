import Link from "next/link";
import { GameCover } from "@/components/art";
import { stateText } from "@/components/game-card";
import { Ring } from "@/components/progress-bar";
import { SyncButton } from "@/components/sync";
import { gameState, sortGames } from "@/lib/progress";
import { requireRepo } from "@/lib/session";

export default async function OverlayHome() {
  const repo = await requireRepo();
  const [games, journey] = await Promise.all([repo.games(), repo.journey()]);
  const chosen = journey.filter((j) => !j.archivedAt).flatMap((j) => games.find((g) => g.appId === j.appId) ?? []);
  const others = sortGames(games, "recent").filter((g) => g.total > 0 && gameState(g) !== "completed" && !chosen.includes(g));
  const list = [...chosen, ...others].slice(0, 40);
  return (
    <main className="min-h-0 flex-1 overflow-y-auto p-5">
      <h1 className="display text-xl">Escolha um jogo</h1>
      <p className="mb-6 mt-1 text-ink-2">Abra um jogo pela Steam e o guia dele aparece aqui sozinho.</p>
      {list.length === 0 && <SyncButton />}
      <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {list.map((g) => (
          <li key={g.appId}>
            <Link href={`/overlay/${g.appId}`} className="flex items-center gap-3 rounded-md border border-line p-2 pr-3 hover:border-edge hover:bg-panel">
              <GameCover game={g} small className="w-11 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{g.name}</span>
                <span className="nums text-sm text-ink-2">{stateText(g)}</span>
              </span>
              <Ring unlocked={g.unlocked} total={g.total} size={42} />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
