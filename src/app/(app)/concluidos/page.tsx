import type { Metadata } from "next";
import Link from "next/link";
import { GameCover } from "@/components/art";
import { CineGrid } from "@/components/cine/cards";
import { DeskGrid } from "@/components/desk/cards";
import { Empty, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { date, hours, plural } from "@/lib/format";
import { gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import { requireRepo } from "@/lib/session";
import { readSkin } from "@/lib/skin";
import type { Game } from "@/lib/types";

export const metadata: Metadata = { title: "Platinas" };

export default async function CompletedPage() {
  const repo = await requireRepo();
  const [games, skin] = await Promise.all([repo.games(), readSkin()]);
  const desk = skin === "vapor";
  const when = (g: Game) => (g.completedAt ? `Platinado em ${date(g.completedAt)}` : undefined);
  const done = games
    .filter((g) => gameState(g) === "completed")
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const closest = games
    .filter((g) => gameState(g) === "in_progress" && g.unlocked > 0)
    .sort((a, b) => b.unlocked / b.total - a.unlocked / a.total)[0];
  const total = done.reduce((n, g) => n + g.total, 0);

  return (
    <>
      <PageHeader title="Platinas">
        {done.length ? `${plural(done.length, "jogo", "jogos")}, ${plural(total, "conquista", "conquistas")}` : undefined}
      </PageHeader>
      {done.length === 0 ? (
        <Empty
          title="Nenhuma platina ainda"
          action={
            closest && (
              <Button asChild variant="primary">
                <Link href={gameHref(closest.appId)}>Ver o que falta</Link>
              </Button>
            )
          }
        >
          {closest ? `Mais próximo: ${closest.name}, ${percent(closest.unlocked, closest.total)}%.` : "Os jogos com todas as conquistas aparecem aqui."}
        </Empty>
      ) : desk ? (
        <DeskGrid games={done} note={when} />
      ) : skin === "estacao" ? (
        <div className="cine-solo">
          <CineGrid games={done} note={when} />
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]">
          {done.map((g) => (
            <li key={g.appId}>
              <Link href={gameHref(g.appId)} data-jogo className="group block">
                <span className="salta">
                  <span className="metal shine block rounded-lg p-1.5">
                    <GameCover game={g} large className="aspect-4/5" />
                    <span className="nums flex items-center justify-between gap-2 px-1 pb-0.5 pt-2 text-bg">
                      <span className="display min-w-0 truncate text-sm">{g.name}</span>
                      <span className="display text-sm">100%</span>
                    </span>
                  </span>
                </span>
              </Link>
              <p className="legenda nums mt-3 text-sm text-ink-2">
                {plural(g.total, "conquista", "conquistas")}
                {g.playtimeMinutes > 0 && ` em ${hours(g.playtimeMinutes)}`}
                {g.completedAt && <span className="block text-ink-3">{date(g.completedAt)}</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
