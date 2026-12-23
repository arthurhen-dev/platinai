import { ExternalLink } from "lucide-react";
import { CATEGORY_LABEL } from "@/lib/classify";
import { plural } from "@/lib/format";
import { missableSearch } from "@/lib/links";
import type { buildRoadmap } from "@/lib/roadmap";
import { cn } from "@/lib/utils";
import { AchievementRow } from "./achievement-list";
import { Warning } from "./guides";

export function RoadmapView({
  map,
  game,
  base,
  dense,
  active,
}: {
  map: ReturnType<typeof buildRoadmap>;
  game: { appId: number; name: string };
  base: string | null;
  dense?: boolean;
  active?: string | null;
}) {
  return (
    <div>
      <p className="max-w-[70ch] text-sm text-ink-2">
        Ainda não pesquisamos este jogo. Este roteiro usa os dados da Steam: separa por tipo e começa pelo que mais gente já fez. Etiqueta tracejada é palpite nosso, pela descrição.
      </p>
      {map.missable.length > 0 && (
        <div className="mt-4 max-w-[72ch]">
          <Warning>
            <strong className="font-semibold">Faça antes de avançar na história:</strong> {map.missable.map((a) => a.name).join(", ")}.
          </Warning>
        </div>
      )}
      {map.unchecked.length > 0 && (
        <p className="mt-4 max-w-[72ch] border-l-2 border-edge pl-3 text-sm text-ink-2">
          {plural(map.unchecked.length, "conquista ainda não tem", "conquistas ainda não têm")} confirmação sobre ser perdível.{" "}
          <a href={missableSearch(game.name)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink underline underline-offset-3">
            Pesquisar na internet <ExternalLink className="size-3" />
          </a>
        </p>
      )}
      <div className="mt-6 grid gap-2">
        {map.groups.map((g, i) => {
          const done = g.pending.length === 0;
          return (
            <details key={g.category} open={!done && (map.groups.findIndex((x) => x.pending.length > 0) === i || !dense)} className="border-b border-line pb-2">
              <summary className="flex h-12 cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                <span className={cn("display", done && "text-ink-3")}>{CATEGORY_LABEL[g.category]}</span>
                <span className={cn("nums text-sm", done ? "text-done-2" : "text-ink-2")}>{done ? "Tudo feito" : `${g.done} de ${g.total}`}</span>
              </summary>
              {!done && (
                <ul>
                  {g.pending.map((a) => (
                    <AchievementRow key={a.apiName} a={a} base={base} dense={dense} active={active} />
                  ))}
                </ul>
              )}
            </details>
          );
        })}
      </div>
    </div>
  );
}
