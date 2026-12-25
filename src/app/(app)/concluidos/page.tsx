import type { Metadata } from "next";
import Link from "next/link";
import { GameCover } from "@/components/art";
import { Empty, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { date, hours, plural } from "@/lib/format";
import { gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import { requireRepo } from "@/lib/session";

export const metadata: Metadata = { title: "Platinas" };

export default async function CompletedPage() {
  const repo = await requireRepo();
  const games = await repo.games();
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
        {done.length ? `${plural(done.length, "jogo", "jogos")} e ${plural(total, "conquista", "conquistas")}.` : undefined}
      </PageHeader>
      {done.length === 0 ? (
        <Empty
          title="Sua primeira platina vai aparecer aqui"
          action={
            closest && (
              <Button asChild variant="primary">
                <Link href={gameHref(closest.appId)}>Continuar {closest.name}</Link>
              </Button>
            )
          }
        >
          {closest ? `${closest.name} é o mais perto, com ${percent(closest.unlocked, closest.total)}%.` : "Feche 100% de um jogo e ele entra aqui."}
        </Empty>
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
