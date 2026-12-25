import { ExternalLink } from "lucide-react";
import { autoRoteiro } from "@/lib/auto-roteiro";
import { canResearch } from "@/lib/guides/provider";
import { missableSearch } from "@/lib/links";
import type { Repo } from "@/lib/repo";
import type { Achievement, Game } from "@/lib/types";
import { GenerateGuide } from "./generate-guide";
import { PlatinumGuideView } from "./guides";

/** Roteiro até o 100%, em todo jogo: o pesquisado, quando existe; senão, um montado com os dados da Steam. */
export async function GameRoteiro({ repo, game, achievements, base }: { repo: Repo; game: Game; achievements: Achievement[]; base: string | null }) {
  const guide = await repo.platinumGuide(game.appId);
  if (guide) return <PlatinumGuideView guide={guide} achievements={achievements} base={base} active={game.activeApiName} />;
  return (
    <>
      {repo.mode === "steam" && canResearch() && (
        <div className="mb-6">
          <GenerateGuide appId={game.appId} apiName={null} />
        </div>
      )}
      <PlatinumGuideView guide={autoRoteiro(achievements)} achievements={achievements} base={base} active={game.activeApiName}>
        {achievements.some((a) => !a.unlocked && a.missable === null) && (
          <p className="mt-2 text-sm text-ink-2">
            A Steam não informa as conquistas perdíveis.{" "}
            <a href={missableSearch(game.name)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink underline underline-offset-3">
              Pesquisar <ExternalLink className="size-3" />
            </a>
          </p>
        )}
      </PlatinumGuideView>
    </>
  );
}
