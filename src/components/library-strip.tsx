import Link from "next/link";
import { gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import type { Game } from "@/lib/types";

/**
 * A biblioteca inteira em uma linha: cada barra é um jogo e a altura é a conclusão.
 * Da esquerda para a direita, do que está pronto ao que nem começou.
 */
export function LibraryStrip({ games }: { games: Game[] }) {
  const bars = games
    .filter((g) => g.total > 0)
    .sort((a, b) => b.unlocked / b.total - a.unlocked / a.total || b.total - a.total);
  if (bars.length === 0) return null;
  return (
    <div>
      <ul className="flex h-28 items-end gap-px overflow-hidden sm:h-36" style={{ columnGap: bars.length > 150 ? 0 : bars.length > 60 ? 1 : 3 }}>
        {bars.map((g) => {
          const p = percent(g.unlocked, g.total);
          const label = `${g.name}: ${p}%`;
          return (
            <li key={g.appId} className="h-full min-w-0 flex-1">
              <Link href={gameHref(g.appId)} title={label} aria-label={label} className="group flex h-full items-end bg-panel hover:bg-raise">
                <span
                  className={gameState(g) === "completed" ? "plate block w-full" : "block w-full bg-blue group-hover:bg-blue-ink"}
                  style={{ height: p === 0 ? 2 : `${p}%`, opacity: p === 0 ? 0.5 : 1 }}
                />
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-ink-2">
        <span className="flex items-center gap-2"><span className="plate size-2.5" />Platinado</span>
        <span className="flex items-center gap-2"><span className="size-2.5 bg-blue" />Começado</span>
        <span>Cada barra é um jogo com conquistas.</span>
      </p>
    </div>
  );
}
