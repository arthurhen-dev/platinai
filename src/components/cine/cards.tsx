import Link from "next/link";
import { hours } from "@/lib/format";
import { gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { WideCover } from "../art";
import { stateText } from "../game-card";
import { Medal } from "../medal";
import { ProgressBar } from "../progress-bar";

/**
 * Estação: a imagem do jogo é o cartão. Nome e porcentagem ficam sobre ela; o resto aparece quando a pessoa para nele.
 * `note` troca a linha de detalhes. `left` mostra quantas faltam, no lugar de quantas já foram.
 */
export function CineCard({ game: g, note, left }: { game: Game; note?: string; left?: boolean }) {
  const done = gameState(g) === "completed";
  const missing = g.total - g.unlocked;
  const detail = note ?? [left && missing > 0 ? `${missing === 1 ? "Falta" : "Faltam"} ${missing}` : stateText(g), g.playtimeMinutes > 0 && hours(g.playtimeMinutes)].filter(Boolean).join(", ");
  return (
    <Link href={gameHref(g.appId)} data-jogo="cine" data-acende className="cine-cartao block">
      <span className="salta">
        <CineFrame>
          <WideCover game={g} scenic />
          <span className="cine-legenda">
            <span className="flex items-end justify-between gap-3">
              <span className="cine-nome">{g.name}</span>
              {g.total > 0 && (
                <span className={cn("nums flex shrink-0 items-center gap-1 text-sm font-semibold", done && "text-done")}>
                  {done && <Medal className="size-4" />}
                  {percent(g.unlocked, g.total)}%
                </span>
              )}
            </span>
            <span className="cine-detalhe nums">{detail}</span>
          </span>
          {g.total > 0 && <ProgressBar unlocked={g.unlocked} total={g.total} label={`Progresso em ${g.name}`} className="cine-trilha" />}
        </CineFrame>
      </span>
    </Link>
  );
}

/** O recorte da imagem. A luz em volta fica fora dele, no cartão. */
export function CineFrame({ children }: { children: React.ReactNode }) {
  return <span className="cine-quadro">{children}</span>;
}

export function CineGrid({ games, note, left }: { games: Game[]; note?: (g: Game) => string | undefined; left?: boolean }) {
  return (
    <ul className="cine-grade">
      {games.map((g) => (
        <li key={g.appId} className="min-w-0">
          <CineCard game={g} note={note?.(g)} left={left} />
        </li>
      ))}
    </ul>
  );
}
