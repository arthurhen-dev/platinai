import type { Game, GameState, LibrarySort } from "./types";

export function gameState(g: Pick<Game, "achStatus" | "total" | "unlocked" | "playtimeMinutes">): GameState {
  if (g.achStatus === "none") return "unavailable";
  // Um jogo já lido continua valendo mesmo que a última tentativa tenha falhado.
  if (g.total === 0) return "unread";
  if (g.unlocked >= g.total) return "completed";
  if (g.unlocked > 0 || g.playtimeMinutes > 0) return "in_progress";
  return "not_started";
}

/** A última leitura da biblioteca ainda não foi conferida até o fim: o programa foi fechado no meio. */
export const unfinished = (p: { librarySyncedAt: string | null; achievementsSyncedAt: string | null }) =>
  Boolean(p.librarySyncedAt && (!p.achievementsSyncedAt || p.achievementsSyncedAt < p.librarySyncedAt));

/** Arredonda para baixo e nunca mostra 100% antes da última conquista. */
export function percent(unlocked: number, total: number): number {
  if (total <= 0) return 0;
  if (unlocked >= total) return 100;
  const p = Math.floor((unlocked / total) * 100);
  return unlocked > 0 ? Math.max(1, p) : 0;
}

export function overview(games: Game[]) {
  const count: Record<GameState, number> = { completed: 0, in_progress: 0, not_started: 0, unavailable: 0, unread: 0 };
  let unlocked = 0;
  let total = 0;
  let minutes = 0;
  for (const g of games) {
    count[gameState(g)]++;
    unlocked += g.unlocked;
    total += g.total;
    minutes += g.playtimeMinutes;
  }
  const completable = count.completed + count.in_progress + count.not_started;
  return {
    games: games.length,
    count,
    completable,
    unlocked,
    total,
    remaining: total - unlocked,
    minutes,
    achievementPercent: percent(unlocked, total),
    gamePercent: percent(count.completed, completable),
  };
}
export type Overview = ReturnType<typeof overview>;

const time = (iso: string | null) => (iso ? Date.parse(iso) : 0);

export function sortGames(games: Game[], sort: LibrarySort): Game[] {
  const byName = (a: Game, b: Game) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
  // Jogos sem conquistas lidas vão para o fim quando a ordem é por conclusão.
  const ratio = (g: Game) => (g.total > 0 ? g.unlocked / g.total : null);
  const byRatio = (dir: 1 | -1) => (a: Game, b: Game) => {
    const x = ratio(a);
    const y = ratio(b);
    if (x === null || y === null) return x === y ? byName(a, b) : x === null ? 1 : -1;
    return (x - y) * dir || byName(a, b);
  };
  const compare = {
    recent: (a: Game, b: Game) =>
      time(b.lastPlayedAt) - time(a.lastPlayedAt) || b.playtime2Weeks - a.playtime2Weeks || byName(a, b),
    playtime: (a: Game, b: Game) => b.playtimeMinutes - a.playtimeMinutes || byName(a, b),
    percent_desc: byRatio(-1),
    percent_asc: byRatio(1),
    name: byName,
  }[sort];
  return [...games].sort(compare);
}

/** O que mostrar primeiro no Início: o jogo do momento, os mais perto do 100% e, sem isso, por onde começar. `listed` já tem seção própria. */
export function shelves(games: Game[], listed: number[] = [], limit = 6) {
  const started = games.filter((g) => gameState(g) === "in_progress");
  const current = sortGames(started, "recent").find((g) => g.lastPlayedAt) ?? null;
  const closest = started
    .filter((g) => g !== current && !listed.includes(g.appId) && g.unlocked / g.total >= ALMOST)
    .sort((a, b) => b.unlocked / b.total - a.unlocked / a.total || a.total - a.unlocked - (b.total - b.unlocked))
    .slice(0, limit);
  // Poucas conquistas não quer dizer fácil: a tela só mostra a quantidade.
  const short = games
    .filter((g) => gameState(g) === "not_started" && !listed.includes(g.appId) && g.total <= SHORT)
    .sort((a, b) => a.total - b.total || a.name.localeCompare(b.name, "pt-BR"))
    .slice(0, limit);
  return { current, closest, short };
}
const ALMOST = 0.6;
const SHORT = 20;

const ACHIEVEMENT_MILESTONES = [1, 10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000];
const GAME_MILESTONES = [1, 3, 5, 10, 25, 50, 100, 250, 500];

function ladder(steps: number[], value: number) {
  const reached = steps.filter((s) => value >= s);
  const next = steps.find((s) => value < s) ?? null;
  return { reached, next, value };
}

export function milestones(o: Overview) {
  return {
    achievements: ladder(ACHIEVEMENT_MILESTONES, o.unlocked),
    games: ladder(GAME_MILESTONES, o.count.completed),
  };
}
