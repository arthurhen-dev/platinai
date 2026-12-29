import Link from "next/link";
import { dateTime, hours, num, rarity } from "@/lib/format";
import { achievementHref } from "@/lib/links";
import { gameState, overview, shelves, sortGames } from "@/lib/progress";
import type { Game, GoalMark, UnlockEvent } from "@/lib/types";
import { AchievementIcon } from "../art";
import { Warning } from "../guides";
import { Section } from "../page";
import { Button } from "../ui/button";
import { DeskGrid } from "./cards";
import { DeskNow } from "./now";

const more = "shrink-0 text-sm text-ink-2 underline-offset-4 hover:text-ink hover:underline";

/** Números em painéis, um ao lado do outro. */
export function DeskFigures({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="desk-panel flex flex-col-reverse gap-0.5 px-5 py-4">
          <dt className="text-xs text-ink-3">{i.label}</dt>
          <dd className="nums text-xl font-semibold">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Início do tema Vapor: o jogo do momento, a grade de jogos e, ao lado, o que aconteceu por último. */
export function DeskHome({ games, wanted, recent, missable, inside }: { games: Game[]; wanted: Game[]; recent: UnlockEvent[]; missable: GoalMark[]; inside: boolean }) {
  const { current, closest, short } = shelves(games, wanted.map((g) => g.appId), 8);
  const o = overview(games);
  const shown = new Set([current?.appId, ...closest.map((g) => g.appId), ...wanted.slice(0, 8).map((g) => g.appId)]);
  const played = sortGames(games, "recent").filter((g) => !shown.has(g.appId) && gameState(g) !== "unavailable" && (g.lastPlayedAt || g.playtimeMinutes > 0));
  const others = played.length ? played : sortGames(games, "recent").filter((g) => !shown.has(g.appId));
  const side = recent.length > 0 || missable.length > 0;
  return (
    <div className="grid gap-5">
      <h1 className="sr-only">Início</h1>
      <DeskFigures
        items={[
          { label: "Jogos na Steam", value: num(o.games) },
          { label: "Platinados", value: num(o.count.completed) },
          { label: "Conquistas", value: num(o.unlocked) },
          { label: "Horas jogadas", value: hours(o.minutes) },
        ]}
      />
      <div className={side ? "grid items-start gap-5 min-[84rem]:grid-cols-[minmax(0,1fr)_20rem]" : undefined}>
        <div className="min-w-0">
          <DeskNow last={current} inside={inside} />
          {closest.length > 0 && (
            <Section title="Quase lá" action={<Link href="/biblioteca?ver=quase-la" className={more}>Ver todos</Link>}>
              <DeskGrid games={closest} />
            </Section>
          )}
          <Section title="Lista" action={wanted.length > 0 && <Link href="/jornada" className={more}>Ver todos</Link>}>
            {wanted.length ? (
              <DeskGrid games={wanted.slice(0, 8)} />
            ) : (
              <div className="desk-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <p className="text-sm text-ink-2">Selecione “Quero platinar” em um jogo para adicioná-lo.</p>
                <Button asChild>
                  <Link href="/biblioteca">Abrir Biblioteca</Link>
                </Button>
              </div>
            )}
          </Section>
          {others.length > 0 && (
            <Section title={played.length ? "Jogados recentemente" : "Seus jogos"} action={<Link href="/biblioteca" className={more}>Ver todos</Link>}>
              <DeskGrid games={others.slice(0, 16)} />
            </Section>
          )}
          {closest.length < 3 && short.length > 0 && (
            <Section title="Poucas conquistas">
              <DeskGrid games={short} />
            </Section>
          )}
        </div>
        {side && (
          <aside className="grid min-w-0 gap-5 md:grid-cols-2 min-[84rem]:grid-cols-1" aria-label="Resumo">
            {recent.length > 0 && (
              <section className="desk-panel self-start" aria-labelledby="ultimas">
                <div className="flex items-baseline justify-between gap-3 border-b border-line px-5 py-4">
                  <h2 id="ultimas" className="text-lg font-semibold">
                    Últimas conquistas
                  </h2>
                  <Link href="/estatisticas#historico" className={more}>
                    Ver todas
                  </Link>
                </div>
                <ul>
                  {recent.map((u) => (
                    <li key={`${u.appId}/${u.apiName}`} className="border-b border-line last:border-b-0">
                      <Link href={achievementHref(u.appId, u.apiName)} className="desk-row flex items-center gap-4 px-5 py-3">
                        <AchievementIcon achievement={u} className="size-9" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{u.name}</span>
                          <span className="block truncate text-xs text-ink-2">{u.gameName}</span>
                          <span className="nums block truncate text-xs text-ink-3">{u.unlockedAt ? dateTime(u.unlockedAt) : u.percent !== null ? `${rarity(u.percent)} dos jogadores` : ""}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {missable.length > 0 && (
              <section className="desk-panel self-start" aria-labelledby="perdiveis">
                <h2 id="perdiveis" className="border-b border-line px-5 py-4 text-lg font-semibold">
                  Perdíveis
                </h2>
                <div className="grid gap-3 p-4">
                  {missable.slice(0, 4).map((m) => (
                    <Link key={m.appId + m.apiName} href={achievementHref(m.appId, m.apiName)} className="block rounded-sm hover:brightness-125">
                      <Warning>
                        <span className="font-medium">{m.name}</span>, em {m.gameName}
                      </Warning>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
