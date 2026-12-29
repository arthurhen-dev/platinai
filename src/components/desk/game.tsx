import { ago, dateTime, hours, rarity } from "@/lib/format";
import { percent } from "@/lib/progress";
import type { Achievement, Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { WideCover } from "../art";
import { ProgressBar } from "../progress-bar";

/** Topo da página do jogo: capa, nome, o que se sabe dele, progresso e botões, em um painel só. */
export function DeskGameHeader({ game, mine = true, info, tags, actions }: { game: Game; /** Está na biblioteca: tem progresso para mostrar */ mine?: boolean; info: React.ReactNode; tags: React.ReactNode; actions: React.ReactNode }) {
  const done = game.total > 0 && game.unlocked >= game.total;
  const left = game.total - game.unlocked;
  return (
    <header className="desk-panel grid gap-4 p-4 sm:grid-cols-[17rem_minmax(0,1fr)] sm:gap-6 sm:p-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
      <WideCover game={game} eager className="self-start rounded-sm" />
      <div className="flex min-w-0 flex-col">
        <h1 className="text-[1.5rem] font-bold leading-tight tracking-tight sm:text-[1.75rem]">{game.name}</h1>
        <div className="text-sm [&>p]:mt-2">{info}</div>
        {tags}
        {mine && game.total > 0 && (
          <div className="mt-4">
            <p className="nums mb-2 flex items-baseline justify-between gap-4 text-sm text-ink-2">
              <span>
                {game.unlocked} de {game.total} conquistas{!done && `, ${left === 1 ? "falta 1" : `faltam ${left}`}`}
              </span>
              <span className={cn("text-lg font-semibold", done ? "text-done" : "text-ink")}>{percent(game.unlocked, game.total)}%</span>
            </p>
            <ProgressBar unlocked={game.unlocked} total={game.total} label="Progresso nas conquistas" />
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-3 sm:mt-auto sm:pt-5">{actions}</div>
      </div>
    </header>
  );
}

/** Conteúdo à esquerda e painéis à direita. Em tela menor, `first` sobe e `last` vai para o fim. */
export function DeskColumns({ first, last, children }: { first?: React.ReactNode; last?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mt-5 grid items-start gap-5 min-[84rem]:grid-cols-[minmax(0,1fr)_21rem] min-[84rem]:grid-rows-[auto_1fr]">
      <div className="desk-panel order-2 min-w-0 px-5 pb-5 min-[84rem]:order-1 min-[84rem]:row-span-2">{children}</div>
      <div className="order-1 grid gap-4 empty:hidden min-[84rem]:order-2">{first}</div>
      <div className="order-3 empty:hidden">{last}</div>
    </div>
  );
}

/** Estatísticas do jogo, só com o que a Steam e o roteiro informam. */
export function DeskGameStats({ game, achievements }: { game: Game; achievements: Achievement[] }) {
  const open = achievements.filter((a) => !a.unlocked);
  const got = achievements.filter((a) => a.unlocked);
  const dates = got.flatMap((a) => a.unlockedAt ?? []).sort();
  const rarest = got.filter((a) => a.percent !== null).sort((a, b) => a.percent! - b.percent!)[0];
  const known = achievements.some((a) => a.missable !== null);
  const rows: [string, React.ReactNode][] = [
    ["Desbloqueadas", `${game.unlocked} de ${game.total}`],
    ["Tempo de jogo", game.playtimeMinutes > 0 ? hours(game.playtimeMinutes) : "Não informado"],
    ...(game.lastPlayedAt ? ([["Última sessão", ago(game.lastPlayedAt)]] as [string, string][]) : []),
    ...(open.length ? ([["Perdíveis restantes", known ? String(open.filter((a) => a.missable).length) : "Não informado"]] as [string, string][]) : []),
    ...(open.some((a) => a.online) ? ([["Online ou cooperativas", String(open.filter((a) => a.online).length)]] as [string, string][]) : []),
    ...(dates.length ? ([["Primeira conquista", dateTime(dates[0])], ["Última conquista", dateTime(dates[dates.length - 1])]] as [string, string | null][]) : []),
  ];
  return (
    <section className="desk-panel" aria-labelledby="estatisticas-jogo">
      <h2 id="estatisticas-jogo" className="border-b border-line px-5 py-4 text-lg font-semibold">
        Estatísticas
      </h2>
      <dl className="nums px-5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-line py-2.5 last:border-b-0">
            <dt className="shrink-0 text-ink-3">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
        {rarest && (
          <div className="border-t border-line py-2.5">
            <dt className="text-ink-3">Mais rara desbloqueada</dt>
            <dd className="mt-0.5 flex justify-between gap-4">
              <span className="min-w-0 truncate">{rarest.name}</span>
              <span className="shrink-0 text-ink-2">{rarity(rarest.percent)}</span>
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
