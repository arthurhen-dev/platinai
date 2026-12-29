import Link from "next/link";
import { describe } from "@/lib/describe";
import { rarity } from "@/lib/format";
import { achievementHref } from "@/lib/links";
import type { Achievement } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./art";
import { Tag } from "./tags";
import { FocusToggle } from "./toggles";

/** A próxima conquista, à vista assim que o jogo abre: qual é, como se faz e o botão de levar para o jogo. */
export function NextUp({ a, active, className }: { a: Achievement; active: boolean; className?: string }) {
  return (
    <section aria-labelledby="proxima" data-painel className={cn("rounded-lg border border-line bg-bg/75 p-5 backdrop-blur-md", className)}>
      <h2 id="proxima" className="text-sm font-medium text-ink-2">
        Próxima conquista
      </h2>
      <div className="mt-3 flex gap-4">
        <AchievementIcon achievement={a} />
        <div className="min-w-0 flex-1">
          <Link href={achievementHref(a.appId, a.apiName)} className="line-clamp-1 font-semibold underline-offset-4 hover:underline">
            {a.name}
          </Link>
          <p className="mt-1 line-clamp-3 text-sm text-ink-2">{a.how ?? describe(a)}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <FocusToggle appId={a.appId} apiName={a.apiName} name={a.name} active={active} quiet />
        {a.missable && <Tag tone="rose">Perdível</Tag>}
        {a.percent !== null && <span className="nums text-xs text-ink-2">{rarity(a.percent)} dos jogadores</span>}
      </div>
    </section>
  );
}
