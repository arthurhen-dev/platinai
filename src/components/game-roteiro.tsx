import { canResearch } from "@/lib/guides/provider";
import type { Repo } from "@/lib/repo";
import { buildRoadmap } from "@/lib/roadmap";
import type { Achievement, Game } from "@/lib/types";
import { GenerateGuide } from "./generate-guide";
import { PlatinumGuideView } from "./guides";
import { RoadmapView } from "./roadmap-view";

/** Roteiro até o 100%: o pesquisado, quando existe; senão, um montado com os dados da Steam. */
export async function GameRoteiro({ repo, game, achievements, base, dense }: { repo: Repo; game: Game; achievements: Achievement[]; base: string | null; dense?: boolean }) {
  const guide = await repo.platinumGuide(game.appId);
  if (guide) return <PlatinumGuideView guide={guide} achievements={achievements} base={base} />;
  return (
    <>
      {repo.mode === "steam" && canResearch() && (
        <div className="mb-6">
          <GenerateGuide appId={game.appId} apiName={null} />
        </div>
      )}
      <RoadmapView map={buildRoadmap(achievements, game.activeApiName)} game={game} base={base} dense={dense} active={game.activeApiName} />
    </>
  );
}
