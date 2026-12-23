import { gameState } from "./progress";
import type { Game } from "./types";

const TZ = "America/Sao_Paulo";
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const MAX_SESSIONS = 12;
/** Trocar de jogo ou reabrir em até meia hora ainda é a mesma sessão. */
const JOIN_GAP = 30 * MIN;
/** Sem registro de sessão, conquistas com até duas horas de distância contam como a mesma. */
const GUESS_GAP = 2 * HOUR;

export interface PlaySession {
  appId: number;
  gameName: string;
  startedAt: string;
  endedAt: string;
  source: "live" | "steam";
}
export interface ActivityBar {
  key: string;
  label: string;
  /** Texto completo, para o detalhe e a tabela */
  detail: string;
  achievements: number;
  /** null = não sabemos quanto durou */
  minutes: number | null;
}
export interface ActivityPeriod {
  bars: ActivityBar[];
  achievements: number;
  minutes: number | null;
}
export interface Activity {
  session: ActivityPeriod;
  week: ActivityPeriod;
  month: ActivityPeriod;
}

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
const dayKey = (t: number) => dayFormat.format(t);
const shortFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "numeric" });
const weekdayFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short" });
const fullFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "long" });
const hourFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const listFormat = new Intl.ListFormat("pt-BR");

interface Sitting {
  start: number;
  end: number;
  minutes: number | null;
  games: Set<string>;
  achievements: number;
}

function sittings(sessions: PlaySession[], unlocks: number[]): Sitting[] {
  const tracked: Sitting[] = [];
  for (const s of [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const start = Date.parse(s.startedAt);
    const end = Date.parse(s.endedAt);
    const last = tracked.at(-1);
    if (last && start - last.end <= JOIN_GAP) {
      last.end = Math.max(last.end, end);
      last.minutes! += (end - start) / MIN;
      last.games.add(s.gameName);
    } else {
      tracked.push({ start, end, minutes: (end - start) / MIN, games: new Set([s.gameName]), achievements: 0 });
    }
  }
  const guessed: Sitting[] = [];
  for (const t of unlocks) {
    // A Steam pode registrar a última conquista alguns minutos depois de o jogo fechar.
    const home = tracked.find((s) => t >= s.start - 5 * MIN && t <= s.end + 10 * MIN);
    const last = guessed.at(-1);
    if (home) home.achievements++;
    else if (last && t - last.end <= GUESS_GAP) {
      last.end = t;
      last.achievements++;
    } else guessed.push({ start: t, end: t, minutes: null, games: new Set(), achievements: 1 });
  }
  return [...tracked, ...guessed].sort((a, b) => a.start - b.start);
}

function days(count: number, now: number, sessions: PlaySession[], unlocks: number[], label: (t: number) => string): ActivityPeriod {
  const bars = new Map<string, ActivityBar & { minutes: number }>();
  for (let i = count - 1; i >= 0; i--) {
    const t = now - i * DAY;
    bars.set(dayKey(t), { key: dayKey(t), label: label(t), detail: fullFormat.format(t), achievements: 0, minutes: 0 });
  }
  for (const t of unlocks) {
    const bar = bars.get(dayKey(t));
    if (bar) bar.achievements++;
  }
  for (const s of sessions) {
    const end = Date.parse(s.endedAt);
    // De hora em hora, para dividir a sessão que passa da meia-noite.
    for (let t = Date.parse(s.startedAt); t < end; ) {
      const next = Math.min(end, (Math.floor(t / HOUR) + 1) * HOUR);
      const bar = bars.get(dayKey(t));
      if (bar) bar.minutes += (next - t) / MIN;
      t = next;
    }
  }
  const list = [...bars.values()].map((b) => ({ ...b, minutes: Math.round(b.minutes) }));
  return {
    bars: list,
    achievements: list.reduce((n, b) => n + b.achievements, 0),
    minutes: list.reduce((n, b) => n + b.minutes, 0),
  };
}

export function buildActivity({ sessions, unlocks, now }: { sessions: PlaySession[]; unlocks: string[]; now: Date }): Activity {
  const at = now.getTime();
  const times = unlocks.map((u) => Date.parse(u)).sort((a, b) => a - b);
  const recent = sittings(sessions, times)
    .slice(-MAX_SESSIONS)
    .map((s) => ({
      key: String(s.start),
      label: shortFormat.format(s.start),
      detail: `${fullFormat.format(s.start)}, ${hourFormat.format(s.start)}${s.games.size ? `, ${listFormat.format(s.games)}` : ""}`,
      achievements: s.achievements,
      minutes: s.minutes === null ? null : Math.round(s.minutes),
    }));
  const last = recent.at(-1);
  return {
    session: { bars: recent, achievements: last?.achievements ?? 0, minutes: last ? last.minutes : null },
    week: days(7, at, sessions, times, (t) => weekdayFormat.format(t).replace(".", "")),
    month: days(30, at, sessions, times, (t) => shortFormat.format(t)),
  };
}

/** Média da conclusão de cada jogo já começado. Um jogo pequeno pesa igual a um grande. */
export function averageCompletion(games: Pick<Game, "unlocked" | "total" | "achStatus" | "playtimeMinutes">[]) {
  const started = games.filter((g) => ["completed", "in_progress"].includes(gameState(g)));
  if (started.length === 0) return null;
  return { percent: Math.round((started.reduce((n, g) => n + g.unlocked / g.total, 0) / started.length) * 100), games: started.length };
}
