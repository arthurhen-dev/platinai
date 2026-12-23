import "server-only";
import { enrich, type Mark } from "../classify";
import type { Category, ChecklistItem, CompletionGoal, Facts, Game, GoalMark, JourneyEntry, Preferences, Profile } from "../types";
import { DEMO_GAMES, DEMO_PLATINUM, type DemoGame } from "./demo-data";
import type { PlaySession } from "../activity";
import type { Repo } from "./index";

const DAY = 86_400_000;
const TTL = 6 * 3_600_000;
const MAX_SESSIONS = 200;

interface State {
  touched: number;
  start: number;
  prefs: Preferences;
  flags: Map<number, { favorite: boolean; pinned: boolean; celebrated: boolean; active: string | null }>;
  marks: Map<string, Mark>;
  journey: JourneyEntry[];
  checklist: Map<string, ChecklistItem[]>;
  goals: CompletionGoal[];
}

// Guardado no globalThis para sobreviver ao recarregamento do servidor de desenvolvimento.
const store = ((globalThis as { __platifyDemo?: Map<string, State> }).__platifyDemo ??= new Map());
const id = () => crypto.randomUUID();
const keyOf = (appId: number, apiName: string) => `${appId}/${apiName}`;

function fresh(): State {
  const start = Date.now();
  const entry = (appId: number, position: number, priority: 1 | 2 | 3): JourneyEntry => ({
    appId,
    position,
    priority,
    targetDate: null,
    addedAt: new Date(start - (position + 3) * DAY).toISOString(),
    archivedAt: null,
    compact: false,
  });
  return {
    touched: start,
    start,
    prefs: { libraryView: "grid", librarySort: "recent", celebrations: true, autoSync: true },
    flags: new Map(DEMO_GAMES.map((g) => [g.appId, { favorite: !!g.favorite, pinned: !!g.pinned, celebrated: true, active: null }])),
    marks: new Map([
      [keyOf(900001, "DEMO_10"), { isGoal: true, category: null, missable: null }],
      [keyOf(900003, "DEMO_11"), { isGoal: true, category: null, missable: null }],
    ]),
    journey: [entry(900001, 0, 1), entry(900003, 1, 2), entry(900009, 2, 3)],
    checklist: new Map(),
    goals: [
      { id: id(), kind: "games", target: 5, baseline: 0, deadline: null, createdAt: new Date(start - 20 * DAY).toISOString() },
    ],
  };
}

function stateFor(sid: string): State {
  const now = Date.now();
  for (const [k, s] of store) if (now - s.touched > TTL) store.delete(k);
  let s = store.get(sid);
  if (!s) {
    if (store.size >= MAX_SESSIONS) store.delete(store.keys().next().value!);
    s = fresh();
    store.set(sid, s);
  }
  s.touched = now;
  return s;
}

/** Espalha os desbloqueios entre a primeira e a última data, sempre do mesmo jeito. */
function unlockedAt(g: DemoGame, index: number, start: number): string | null {
  if (index >= g.unlocked) return null;
  const [first, last] = g.span;
  const t = g.unlocked > 1 ? index / (g.unlocked - 1) : 1;
  const wobble = ((g.appId * 7 + index * 13) % 10) / 24;
  return new Date(start - (first + (last - first) * t) * DAY - wobble * DAY).toISOString();
}

const DEMO_TAGS = [
  ["Aventura", "Exploração", "Boa Trama", "Mundo Aberto"],
  ["Ação", "Aventura", "Terceira Pessoa"],
  ["Corrida", "Arcade", "Multijogador"],
  ["RPG", "Fantasia", "Exploração"],
];

export class DemoRepo implements Repo {
  readonly mode = "demo" as const;
  private s: State;
  constructor(sid: string) {
    this.s = stateFor(sid);
  }

  async profile(): Promise<Profile> {
    return {
      id: "demo",
      steamId: null,
      email: null,
      name: "Jogador de exemplo",
      avatarUrl: null,
      libraryPublic: null,
      librarySyncedAt: null,
      achievementsSyncedAt: null,
      createdAt: new Date(this.s.start).toISOString(),
    };
  }
  async preferences() {
    return this.s.prefs;
  }
  async savePreferences(patch: Partial<Preferences>) {
    this.s.prefs = { ...this.s.prefs, ...patch };
  }

  private toGame(g: DemoGame): Game {
    const f = this.s.flags.get(g.appId)!;
    const total = g.achievements.length;
    const done = total > 0 && g.unlocked === total;
    return {
      appId: g.appId,
      name: g.name,
      coverUrl: null,
      headerUrl: null,
      heroUrl: null,
      wideUrl: "",
      tags: DEMO_TAGS[g.appId % DEMO_TAGS.length],
      playtimeMinutes: g.minutes,
      playtime2Weeks: g.recent,
      lastPlayedAt: g.lastPlayed === null ? null : new Date(this.s.start - g.lastPlayed * DAY).toISOString(),
      achStatus: g.noAchievements ? "none" : "ok",
      unlocked: g.unlocked,
      total,
      completedAt: done ? unlockedAt(g, total - 1, this.s.start) : null,
      celebratedAt: done && f.celebrated ? new Date(this.s.start).toISOString() : null,
      favorite: f.favorite,
      pinned: f.pinned,
      activeApiName: f.active,
    };
  }
  private source(appId: number) {
    return DEMO_GAMES.find((g) => g.appId === appId);
  }

  async games() {
    return DEMO_GAMES.map((g) => this.toGame(g));
  }
  async game(appId: number) {
    const g = this.source(appId);
    return g ? this.toGame(g) : null;
  }
  async updateGame(appId: number, patch: { favorite?: boolean; pinned?: boolean; celebrated?: boolean; active?: string | null }) {
    const f = this.s.flags.get(appId);
    if (f) Object.assign(f, patch);
  }

  async achievements(appId: number) {
    const g = this.source(appId);
    if (!g) return [];
    return g.achievements.map((a, position) => {
      const at = unlockedAt(g, position, this.s.start);
      const facts: Facts | null = a.facts
        ? { missable: null, online: null, category: null, difficulty: null, estMinutes: null, note: null, sourceUrl: "", ...a.facts }
        : null;
      return enrich(
        {
          appId,
          apiName: a.apiName,
          name: a.name,
          description: a.description,
          hidden: a.hidden,
          iconUrl: null,
          iconGrayUrl: null,
          percent: a.percent,
          position,
        },
        at ? { unlockedAt: at } : undefined,
        this.s.marks.get(keyOf(appId, a.apiName)),
        facts,
      );
    });
  }

  async setMark(appId: number, apiName: string, patch: { isGoal?: boolean; category?: Category | null; missable?: boolean | null }) {
    const k = keyOf(appId, apiName);
    this.s.marks.set(k, { ...(this.s.marks.get(k) ?? { isGoal: false, category: null, missable: null }), ...patch });
  }

  private async pendingWhere(test: (a: Awaited<ReturnType<DemoRepo["achievements"]>>[number]) => boolean, appIds?: number[]) {
    const out: GoalMark[] = [];
    for (const g of DEMO_GAMES) {
      if (appIds && !appIds.includes(g.appId)) continue;
      for (const a of await this.achievements(g.appId)) {
        if (!a.unlocked && test(a)) {
          out.push({ appId: g.appId, apiName: a.apiName, name: a.name, iconUrl: null, percent: a.percent, gameName: g.name });
        }
      }
    }
    return out;
  }
  goalMarks() {
    return this.pendingWhere((a) => a.isGoal);
  }
  missableAlerts(appIds: number[]) {
    return this.pendingWhere((a) => a.missable === true, appIds);
  }

  private allUnlocks() {
    return DEMO_GAMES.flatMap((g) =>
      g.achievements.slice(0, g.unlocked).map((a, i) => ({
        appId: g.appId,
        apiName: a.apiName,
        name: a.name,
        iconUrl: null,
        percent: a.percent,
        gameName: g.name,
        unlockedAt: unlockedAt(g, i, this.s.start)!,
      })),
    ).sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt));
  }
  async recentUnlocks(limit: number, offset = 0) {
    return this.allUnlocks().slice(offset, offset + limit);
  }
  /** Sessões fictícias em volta das conquistas fictícias, mais alguns dias sem conquista. */
  async playSessions(since: string): Promise<PlaySession[]> {
    const around = this.allUnlocks().map((u, i) => {
      const at = Date.parse(u.unlockedAt);
      return { appId: u.appId, gameName: u.gameName, startedAt: new Date(at - (35 + ((i * 17) % 55)) * 60_000), endedAt: new Date(at + 4 * 60_000) };
    });
    const quiet = [2, 5, 9, 13, 18, 24].map((d, i) => {
      const at = this.s.start - d * DAY - 2 * 3_600_000;
      const g = DEMO_GAMES[i % 4];
      return { appId: g.appId, gameName: g.name, startedAt: new Date(at - (40 + i * 13) * 60_000), endedAt: new Date(at) };
    });
    return [...around, ...quiet]
      .map((s) => ({ ...s, startedAt: s.startedAt.toISOString(), endedAt: s.endedAt.toISOString(), source: "live" as const }))
      .filter((s) => s.endedAt >= since)
      .sort((a, b) => a.endedAt.localeCompare(b.endedAt));
  }
  async unlockTimes(since: string) {
    return this.allUnlocks()
      .map((u) => u.unlockedAt)
      .filter((t) => t >= since);
  }
  async unlockStats() {
    const months = new Map<string, number>();
    const buckets = new Map<number, number>();
    for (const u of this.allUnlocks()) {
      const m = u.unlockedAt.slice(0, 7);
      months.set(m, (months.get(m) ?? 0) + 1);
      const b = u.percent < 5 ? 0 : u.percent < 10 ? 1 : u.percent < 25 ? 2 : u.percent < 50 ? 3 : 4;
      buckets.set(b, (buckets.get(b) ?? 0) + 1);
    }
    return {
      byMonth: [...months].sort().map(([month, total]) => ({ month, total })),
      byRarity: [...buckets].sort((a, b) => a[0] - b[0]).map(([bucket, total]) => ({ bucket, total })),
    };
  }

  async guide(appId: number, apiName: string) {
    const g = this.source(appId)?.achievements.find((a) => a.apiName === apiName)?.guide;
    return g ? { ...g, status: "demo" as const, sources: [], updatedAt: new Date(this.s.start).toISOString() } : null;
  }
  async platinumGuide(appId: number) {
    const g = DEMO_PLATINUM[appId];
    return g ? { ...g, status: "demo" as const, sources: [], updatedAt: new Date(this.s.start).toISOString() } : null;
  }
  async checklist(appId: number, apiName: string) {
    return [...(this.s.checklist.get(keyOf(appId, apiName)) ?? [])];
  }
  async addChecklistItems(appId: number, apiName: string, bodies: string[]) {
    const items = await this.checklist(appId, apiName);
    if (items.length + bodies.length > 100) throw new Error("Limite de 100 etapas por conquista.");
    const start = (items.at(-1)?.position ?? -1) + 1;
    items.push(...bodies.map((body, i) => ({ id: id(), body, done: false, position: start + i })));
    this.s.checklist.set(keyOf(appId, apiName), items);
  }
  async updateChecklistItem(itemId: string, patch: { done?: boolean; body?: string }) {
    for (const [k, items] of this.s.checklist) {
      this.s.checklist.set(
        k,
        items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
      );
    }
  }
  async removeChecklistItem(itemId: string) {
    for (const [k, items] of this.s.checklist) this.s.checklist.set(k, items.filter((i) => i.id !== itemId));
  }

  async covers() {
    return new Map<number, string>();
  }

  async journey() {
    return [...this.s.journey].sort((a, b) => a.position - b.position);
  }
  async addToJourney(appId: number) {
    const position = Math.max(-1, ...this.s.journey.map((e) => e.position)) + 1;
    const current = this.s.journey.find((e) => e.appId === appId);
    if (current) Object.assign(current, { archivedAt: null, position });
    else {
      this.s.journey.push({ appId, position, priority: 2, targetDate: null, addedAt: new Date().toISOString(), archivedAt: null, compact: false });
    }
  }
  async updateJourney(appId: number, patch: { priority?: 1 | 2 | 3; targetDate?: string | null; archived?: boolean; compact?: boolean }) {
    const e = this.s.journey.find((j) => j.appId === appId);
    if (!e) return;
    if (patch.priority) e.priority = patch.priority;
    if (patch.targetDate !== undefined) e.targetDate = patch.targetDate;
    if (patch.compact !== undefined) e.compact = patch.compact;
    if (patch.archived !== undefined) e.archivedAt = patch.archived ? new Date().toISOString() : null;
  }
  async reorderJourney(appIds: number[]) {
    appIds.forEach((appId, position) => {
      const e = this.s.journey.find((j) => j.appId === appId);
      if (e) e.position = position;
    });
  }
  async removeFromJourney(appId: number) {
    this.s.journey = this.s.journey.filter((e) => e.appId !== appId);
  }

  async completionGoals() {
    return [...this.s.goals];
  }
  async addCompletionGoal(goal: Pick<CompletionGoal, "kind" | "target" | "baseline" | "deadline">) {
    if (this.s.goals.length >= 20) throw new Error("Limite de 20 metas ativas.");
    this.s.goals.push({ ...goal, id: id(), createdAt: new Date().toISOString() });
  }
  async removeCompletionGoal(goalId: string) {
    this.s.goals = this.s.goals.filter((g) => g.id !== goalId);
  }

}
