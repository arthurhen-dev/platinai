import type { Metadata } from "next";
import Link from "next/link";
import { ActivityPanel } from "@/components/activity-panel";
import { AchievementIcon } from "@/components/art";
import { ColumnChart } from "@/components/charts";
import { GoalForm, RemoveGoal } from "@/components/goals";
import { LibraryStrip } from "@/components/library-strip";
import { Empty, Figures, PageHeader, Section } from "@/components/page";
import { ProgressBar, Ring } from "@/components/progress-bar";
import { RankedBars } from "@/components/ranked-bars";
import { Button } from "@/components/ui/button";
import { averageCompletion, buildActivity } from "@/lib/activity";
import { dateTime, day, hours, monthLabel, num, plural, rarity } from "@/lib/format";
import { achievementHref } from "@/lib/links";
import { milestones, overview } from "@/lib/progress";
import { requireRepo } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Estatísticas" };
const PAGE = 20;
const BUCKETS = ["Menos de 5%", "5% a 10%", "10% a 25%", "25% a 50%", "50% ou mais"];

export default async function StatsPage({ searchParams }: PageProps<"/estatisticas">) {
  const repo = await requireRepo();
  const page = Math.min(500, Math.max(1, Math.trunc(Number((await searchParams).pagina)) || 1));
  const now = new Date();
  const since = new Date(now.getTime() - 90 * 86_400_000).toISOString();
  const [games, sessions, unlocks, stats, goals, history] = await Promise.all([
    repo.games(),
    repo.playSessions(since),
    repo.unlockTimes(since),
    repo.unlockStats(),
    repo.completionGoals(),
    repo.recentUnlocks(PAGE + 1, (page - 1) * PAGE),
  ]);
  const o = overview(games);
  const m = milestones(o);
  const average = averageCompletion(games);
  const fortnight = games.reduce((n, g) => n + g.playtime2Weeks, 0);

  // Doze meses seguidos, incluindo os que não tiveram nenhuma conquista.
  const totals = new Map(stats.byMonth.map((x) => [x.month, x.total]));
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1)).toISOString().slice(0, 7);
    return { label: monthLabel(key), value: totals.get(key) ?? 0 };
  });
  const rare = BUCKETS.map((label, i) => ({ label, value: stats.byRarity.find((b) => b.bucket === i)?.total ?? 0 }));
  const most = [...games].sort((a, b) => b.playtimeMinutes - a.playtimeMinutes).filter((g) => g.playtimeMinutes > 0).slice(0, 6);

  if (games.length === 0) {
    return (
      <>
        <PageHeader title="Estatísticas" />
        <Empty title="Sem números por enquanto">Atualize seus jogos para ver suas estatísticas.</Empty>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Estatísticas" />
      <Figures
        items={[
          { label: "Conquistas", value: num(o.unlocked) },
          { label: "De tudo que dá para fazer", value: `${o.achievementPercent}%` },
          { label: "Platinados", value: num(o.count.completed), complete: true },
          { label: "Jogos na Steam", value: num(o.games) },
          ...(o.minutes > 0 ? [{ label: "Horas jogadas", value: hours(o.minutes) }] : []),
        ]}
      />

      <div className="mt-12">
        <ActivityPanel
          activity={buildActivity({ sessions, unlocks, now })}
          hoursNote={fortnight > 0 ? `Pela Steam, foram ${hours(fortnight)} nas últimas duas semanas.` : null}
        />
      </div>

      <Section title="Todos os seus jogos">
        {average && (
          <div className="mb-8 flex items-center gap-4">
            <Ring unlocked={average.percent} total={100} size={72} />
            <p className="max-w-[44ch] text-ink-2">
              Você costuma fazer <strong className="font-semibold text-ink">{average.percent}% das conquistas</strong> dos jogos que começa. É a média de{" "}
              {plural(average.games, "jogo", "jogos")}.
            </p>
          </div>
        )}
        <LibraryStrip games={games} />
      </Section>

      <Section title="Conquistas por mês">
        <ColumnChart rows={months} kind="achievements" label="Conquistas desbloqueadas por mês nos últimos doze meses" />
      </Section>

      <div className="grid gap-x-14 lg:grid-cols-2">
        <Section title="Raridade das suas conquistas">
          <p className="-mt-2 mb-5 text-sm text-ink-2">Quantos jogadores também têm cada conquista que você fez.</p>
          <RankedBars rows={rare} />
        </Section>
        <Section title="Mais jogados">
          {most.length ? (
            <RankedBars rows={most.map((g) => ({ label: g.name, value: g.playtimeMinutes }))} format={hours} />
          ) : (
            <p className="text-ink-2">A Steam não mostrou suas horas. Elas podem estar ocultas na privacidade do perfil.</p>
          )}
        </Section>
      </div>

      <Section title="Metas">
        {goals.length > 0 && (
          <ul className="mb-6 grid gap-x-14 sm:grid-cols-2">
            {goals.map((g) => {
              const value = g.kind === "games" ? o.count.completed : o.unlocked;
              const reached = value >= g.target;
              return (
                <li key={g.id} className="border-b border-line py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">
                        {num(g.target)} {g.kind === "games" ? "jogos platinados" : "conquistas"}
                      </p>
                      <p className="nums text-sm text-ink-2">
                        {reached ? "Meta alcançada" : `${num(value)} até agora, faltam ${num(g.target - value)}`}
                        {g.deadline && !reached && `, prazo em ${day(g.deadline)}`}
                      </p>
                    </div>
                    <RemoveGoal id={g.id} />
                  </div>
                  <ProgressBar unlocked={Math.min(value, g.target)} total={g.target} label="Progresso da meta" className="mt-3" />
                </li>
              );
            })}
          </ul>
        )}
        <GoalForm />
      </Section>

      <Section title="Marcos">
        <div className="grid gap-x-14 gap-y-8 lg:grid-cols-2">
          <Ladder title="Conquistas desbloqueadas" {...m.achievements} unit={["conquista", "conquistas"]} />
          <Ladder title="Platinados" {...m.games} unit={["jogo", "jogos"]} />
        </div>
      </Section>

      <Section title="Histórico" className="scroll-mt-20">
        <span id="historico" className="block scroll-mt-24" />
        {history.length ? (
          <ul>
            {history.slice(0, PAGE).map((u) => (
              <li key={`${u.appId}/${u.apiName}`}>
                <Link href={achievementHref(u.appId, u.apiName)} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-line py-2.5 hover:bg-panel sm:grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_4.5rem_10.5rem]">
                  <AchievementIcon achievement={u} className="size-9" />
                  <span className="min-w-0 truncate text-sm font-medium">
                    {u.name}
                    <span className="block truncate font-normal text-ink-2 sm:hidden">{u.gameName}</span>
                  </span>
                  <span className="hidden truncate text-sm text-ink-2 sm:block">{u.gameName}</span>
                  <span className="nums hidden text-right text-sm text-ink-3 sm:block">{rarity(u.percent)}</span>
                  <span className="nums whitespace-nowrap text-right text-sm text-ink-2">{dateTime(u.unlockedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">Nada por aqui ainda.</p>
        )}
        <div className="mt-5 flex gap-2">
          {page > 1 && (
            <Button asChild>
              <Link href={`/estatisticas?pagina=${page - 1}#historico`}>Mais recentes</Link>
            </Button>
          )}
          {history.length > PAGE && (
            <Button asChild>
              <Link href={`/estatisticas?pagina=${page + 1}#historico`}>Mais antigas</Link>
            </Button>
          )}
        </div>
      </Section>
    </>
  );
}

function Ladder({ title, reached, next, value, unit }: { title: string; reached: number[]; next: number | null; value: number; unit: [string, string] }) {
  const steps = [...reached.slice(-4), ...(next ? [next] : [])];
  return (
    <div>
      <h3 className="font-medium">{title}</h3>
      <p className="nums mb-3 text-sm text-ink-2">{next ? `Próximo marco: ${plural(next, ...unit)}. Faltam ${num(next - value)}.` : "Você já passou por todos."}</p>
      <ol className="flex gap-1.5">
        {steps.map((s) => (
          <li key={s} className={cn("display nums flex h-12 min-w-0 flex-1 items-center justify-center rounded-sm text-base", s <= value ? "plate text-bg" : "border border-dashed border-edge text-ink-2")}>
            {num(s)}
          </li>
        ))}
      </ol>
    </div>
  );
}
