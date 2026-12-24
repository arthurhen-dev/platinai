import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { knownCover } from "../capa";
import { enrich, type Mark, type RawAchievement } from "../classify";
import { roteiroFacts, roteiroGuide, roteiroMissable, roteiroStep, withHow } from "../roteiros";
import { inPortuguese, nameOf } from "../traducao";
import type { AchStatus, Category, Facts, Game, GoalMark, Guide, PlatinumGuide, Preferences, Profile } from "../types";
import type { Repo } from "./index";

/* eslint-disable @typescript-eslint/no-explicit-any -- linhas cruas do PostgREST, convertidas logo abaixo */
type Row = Record<string, any>;

function check<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  return result.data as NonNullable<T>;
}

/** O PostgREST limita cada resposta a 1000 linhas. */
async function all(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>) {
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const chunk = check(await page(from, from + 999));
    rows.push(...chunk);
    if (chunk.length < 1000) return rows;
  }
}

export const toProfile = (r: Row, email: string | null): Profile => ({
  id: r.id,
  email,
  steamId: r.steam_id,
  name: r.persona_name,
  avatarUrl: r.avatar_url,
  libraryPublic: r.library_public,
  librarySyncedAt: r.library_synced_at,
  achievementsSyncedAt: r.achievements_synced_at,
  createdAt: r.created_at,
});

const GAME_COLUMNS =
  "app_id, playtime_minutes, playtime_2weeks, last_played_at, ach_status, unlocked_count, total_count, completed_at, celebrated_at, provisional, favorite, pinned, active_api_name, games(name, cover_url, header_url, hero_url, wide_url, tags)";
const toGame = (r: Row): Game => ({
  appId: r.app_id,
  name: r.games.name,
  coverUrl: r.games.cover_url ?? knownCover(r.app_id),
  headerUrl: r.games.header_url,
  heroUrl: r.games.hero_url,
  wideUrl: r.games.wide_url,
  tags: r.games.tags,
  playtimeMinutes: r.playtime_minutes,
  playtime2Weeks: r.playtime_2weeks,
  lastPlayedAt: r.last_played_at,
  achStatus: r.ach_status as AchStatus,
  unlocked: r.unlocked_count,
  total: r.total_count,
  completedAt: r.completed_at,
  celebratedAt: r.celebrated_at,
  provisional: r.provisional,
  favorite: r.favorite,
  pinned: r.pinned,
  activeApiName: r.active_api_name,
});

const numeric = (v: unknown) => (v === null || v === undefined ? null : Number(v));

const toRaw = (r: Row): RawAchievement => ({
  appId: r.app_id,
  apiName: r.api_name,
  name: r.display_name,
  description: r.description,
  hidden: r.hidden,
  iconUrl: r.icon_url,
  iconGrayUrl: r.icon_gray_url,
  percent: numeric(r.global_percent),
  position: r.position,
});

const toFacts = (r: Row): Facts => ({
  missable: r.missable,
  online: r.online,
  category: r.category as Category | null,
  difficulty: r.difficulty,
  estMinutes: r.est_minutes,
  note: r.note,
  sourceUrl: r.source_url,
});

const DEFAULTS: Preferences = { libraryView: "grid", librarySort: "recent", celebrations: true, autoSync: true };

export class SupabaseRepo implements Repo {
  readonly mode = "steam" as const;
  constructor(
    private db: SupabaseClient,
    private me: Profile,
  ) {}

  private get uid() {
    return this.me.id;
  }

  async profile() {
    return this.me;
  }

  async preferences(): Promise<Preferences> {
    const { data, error } = await this.db.from("user_preferences").select("*").eq("user_id", this.uid).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return DEFAULTS;
    return {
      libraryView: data.library_view,
      librarySort: data.library_sort,
      celebrations: data.celebrations,
      autoSync: data.auto_sync,
    };
  }

  async savePreferences(patch: Partial<Preferences>) {
    const p = { ...(await this.preferences()), ...patch };
    check(
      await this.db
        .from("user_preferences")
        .upsert({
          user_id: this.uid,
          library_view: p.libraryView,
          library_sort: p.librarySort,
          celebrations: p.celebrations,
          auto_sync: p.autoSync,
          updated_at: new Date().toISOString(),
        })
        .select("user_id"),
    );
  }

  async games() {
    const rows = await all((a, b) =>
      this.db.from("user_games").select(GAME_COLUMNS).eq("user_id", this.uid).eq("owned", true).order("app_id").range(a, b),
    );
    return rows.map(toGame);
  }

  async game(appId: number) {
    const { data, error } = await this.db
      .from("user_games")
      .select(GAME_COLUMNS)
      .eq("user_id", this.uid)
      .eq("app_id", appId)
      .eq("owned", true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toGame(data) : null;
  }

  async updateGame(appId: number, patch: { favorite?: boolean; pinned?: boolean; celebrated?: boolean; active?: string | null }) {
    const values: Row = {};
    if (patch.active !== undefined) values.active_api_name = patch.active;
    if (patch.favorite !== undefined) values.favorite = patch.favorite;
    if (patch.pinned !== undefined) values.pinned = patch.pinned;
    if (patch.celebrated) values.celebrated_at = new Date().toISOString();
    check(await this.db.from("user_games").update(values).eq("user_id", this.uid).eq("app_id", appId).select("app_id"));
  }

  async achievements(appId: number) {
    const [raw, unlocks, marks, facts] = await Promise.all([
      all((a, b) => this.db.from("achievements").select("*").eq("app_id", appId).order("position").order("api_name").range(a, b)),
      all((a, b) =>
        this.db
          .from("user_achievements")
          .select("api_name, unlocked_at")
          .eq("user_id", this.uid)
          .eq("app_id", appId)
          .order("api_name")
          .range(a, b),
      ),
      all((a, b) =>
        this.db.from("achievement_marks").select("*").eq("user_id", this.uid).eq("app_id", appId).order("api_name").range(a, b),
      ),
      all((a, b) => this.db.from("achievement_facts").select("*").eq("app_id", appId).order("api_name").range(a, b)),
    ]);
    const unlockBy = new Map(unlocks.map((u) => [u.api_name as string, { unlockedAt: u.unlocked_at as string | null }]));
    const markBy = new Map<string, Mark>(
      marks.map((m) => [m.api_name, { isGoal: m.is_goal, category: m.category, missable: m.missable }]),
    );
    const factBy = new Map(facts.map((f) => [f.api_name as string, toFacts(f)]));
    const list = raw.map((r) => enrich(toRaw(r), unlockBy.get(r.api_name), markBy.get(r.api_name), factBy.get(r.api_name) ?? roteiroFacts(appId, r.api_name)));
    return withHow(inPortuguese(appId, list, raw as { api_name: string; description: string | null }[]));
  }

  async setMark(appId: number, apiName: string, patch: { isGoal?: boolean; category?: Category | null; missable?: boolean | null }) {
    const { data, error } = await this.db
      .from("achievement_marks")
      .select("*")
      .eq("user_id", this.uid)
      .eq("app_id", appId)
      .eq("api_name", apiName)
      .maybeSingle();
    if (error) throw new Error(error.message);
    check(
      await this.db
        .from("achievement_marks")
        .upsert({
          user_id: this.uid,
          app_id: appId,
          api_name: apiName,
          is_goal: patch.isGoal ?? data?.is_goal ?? false,
          category: patch.category !== undefined ? patch.category : (data?.category ?? null),
          missable: patch.missable !== undefined ? patch.missable : (data?.missable ?? null),
          updated_at: new Date().toISOString(),
        })
        .select("api_name"),
    );
  }

  /** Completa marcações com nome, jogo e raridade, descartando as já desbloqueadas. */
  private async resolveMarks(rows: Row[]): Promise<GoalMark[]> {
    if (rows.length === 0) return [];
    const appIds = [...new Set(rows.map((r) => r.app_id as number))];
    const [ach, unlocks] = await Promise.all([
      all((a, b) =>
        this.db
          .from("achievements")
          .select("app_id, api_name, display_name, icon_url, global_percent, games(name)")
          .in("app_id", appIds)
          .order("app_id")
          .order("api_name")
          .range(a, b),
      ),
      all((a, b) =>
        this.db
          .from("user_achievements")
          .select("app_id, api_name")
          .eq("user_id", this.uid)
          .in("app_id", appIds)
          .order("app_id")
          .order("api_name")
          .range(a, b),
      ),
    ]);
    const id = (r: Row) => `${r.app_id}/${r.api_name}`;
    const done = new Set(unlocks.map(id));
    const byId = new Map(ach.map((a) => [id(a), a]));
    return rows.flatMap((r) => {
      const a = byId.get(id(r));
      if (!a || done.has(id(r))) return [];
      return [
        {
          appId: r.app_id,
          apiName: r.api_name,
          name: nameOf(r.app_id, r.api_name, a.display_name),
          iconUrl: a.icon_url,
          percent: numeric(a.global_percent),
          gameName: a.games.name,
        },
      ];
    });
  }

  async goalMarks() {
    const rows = await all((a, b) =>
      this.db
        .from("achievement_marks")
        .select("app_id, api_name")
        .eq("user_id", this.uid)
        .eq("is_goal", true)
        .order("updated_at", { ascending: false })
        .order("api_name")
        .range(a, b),
    );
    return this.resolveMarks(rows);
  }

  async missableAlerts(appIds: number[]) {
    if (appIds.length === 0) return [];
    const [marks, facts] = await Promise.all([
      this.db.from("achievement_marks").select("app_id, api_name, missable").eq("user_id", this.uid).in("app_id", appIds).not("missable", "is", null),
      this.db.from("achievement_facts").select("app_id, api_name").in("app_id", appIds).eq("missable", true),
    ]);
    const mine = check(marks) as Row[];
    const id = (r: Row) => `${r.app_id}/${r.api_name}`;
    const denied = new Set(mine.filter((m) => m.missable === false).map(id));
    const merged = new Map<string, Row>();
    for (const r of [...mine.filter((m) => m.missable), ...(check(facts) as Row[]), ...appIds.flatMap(roteiroMissable)]) {
      if (!denied.has(id(r))) merged.set(id(r), r);
    }
    return this.resolveMarks([...merged.values()]);
  }

  async recentUnlocks(limit: number, offset = 0) {
    const rows = check(
      await this.db
        .from("unlock_feed")
        .select("*")
        .eq("user_id", this.uid)
        .not("unlocked_at", "is", null)
        .order("unlocked_at", { ascending: false })
        .order("api_name")
        .range(offset, offset + limit - 1),
    ) as Row[];
    return rows.map((r) => ({
      appId: r.app_id,
      apiName: r.api_name,
      name: nameOf(r.app_id, r.api_name, r.display_name),
      iconUrl: r.icon_url,
      percent: numeric(r.global_percent),
      gameName: r.game_name,
      unlockedAt: r.unlocked_at,
    }));
  }

  async playSessions(since: string) {
    const rows = await all((a, b) =>
      this.db
        .from("play_sessions")
        .select("app_id, source, started_at, ended_at, user_games(games(name))")
        .eq("user_id", this.uid)
        .gte("ended_at", since)
        .order("ended_at")
        .order("id")
        .range(a, b),
    );
    return rows.map((r) => ({
      appId: r.app_id as number,
      gameName: r.user_games.games.name as string,
      startedAt: r.started_at as string,
      endedAt: r.ended_at as string,
      source: r.source as "live" | "steam",
    }));
  }

  async unlockTimes(since: string) {
    const rows = await all((a, b) =>
      this.db.from("user_achievements").select("unlocked_at").eq("user_id", this.uid).gte("unlocked_at", since).order("unlocked_at").order("api_name").range(a, b),
    );
    return rows.map((r) => r.unlocked_at as string);
  }

  async unlockStats() {
    const [months, rarity] = await Promise.all([this.db.rpc("unlocks_by_month"), this.db.rpc("unlocks_by_rarity")]);
    return {
      byMonth: (check(months) as Row[]).map((r) => ({ month: r.month as string, total: Number(r.total) })),
      byRarity: (check(rarity) as Row[]).map((r) => ({ bucket: r.bucket as number, total: Number(r.total) })),
    };
  }

  async guide(appId: number, apiName: string): Promise<Guide | null> {
    const { data, error } = await this.db.from("guides").select("*").eq("app_id", appId).eq("api_name", apiName).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return roteiroStep(appId, apiName);
    return {
      status: data.status,
      objective: data.objective,
      strategy: data.strategy,
      steps: data.steps,
      tips: data.tips,
      pitfalls: data.pitfalls,
      warnings: data.warnings,
      difficulty: data.difficulty,
      estMinutes: data.est_minutes,
      missable: data.missable,
      online: data.online,
      sources: data.sources,
      updatedAt: data.updated_at,
    };
  }

  async platinumGuide(appId: number): Promise<PlatinumGuide | null> {
    const { data, error } = await this.db.from("platinum_guides").select("*").eq("app_id", appId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return roteiroGuide(appId);
    return {
      status: data.status,
      summary: data.summary,
      playthroughs: data.playthroughs,
      estHours: data.est_hours,
      stages: data.stages,
      sources: data.sources,
      updatedAt: data.updated_at,
    };
  }

  async checklist(appId: number, apiName: string) {
    return check(
      await this.db
        .from("checklist_items")
        .select("id, body, done, position")
        .eq("user_id", this.uid)
        .eq("app_id", appId)
        .eq("api_name", apiName)
        .order("position")
        .order("created_at"),
    );
  }

  async addChecklistItems(appId: number, apiName: string, bodies: string[]) {
    const current = await this.checklist(appId, apiName);
    if (current.length + bodies.length > 100) throw new Error("Limite de 100 etapas por conquista.");
    const start = (current.at(-1)?.position ?? -1) + 1;
    check(
      await this.db
        .from("checklist_items")
        .insert(bodies.map((body, i) => ({ user_id: this.uid, app_id: appId, api_name: apiName, body, position: start + i })))
        .select("id"),
    );
  }

  async updateChecklistItem(id: string, patch: { done?: boolean; body?: string }) {
    check(await this.db.from("checklist_items").update(patch).eq("id", id).eq("user_id", this.uid).select("id"));
  }

  async removeChecklistItem(id: string) {
    check(await this.db.from("checklist_items").delete().eq("id", id).eq("user_id", this.uid).select("id"));
  }

  async covers(appIds: number[]) {
    const found = new Map<number, string>();
    for (let i = 0; i < appIds.length; i += 300) {
      const rows = check(await this.db.from("games").select("app_id, cover_url").not("cover_url", "is", null).in("app_id", appIds.slice(i, i + 300))) as Row[];
      for (const r of rows) found.set(r.app_id, r.cover_url);
    }
    for (const id of appIds) if (!found.has(id) && knownCover(id)) found.set(id, knownCover(id)!);
    return found;
  }

  async journey() {
    const rows = await all((a, b) =>
      this.db.from("journey_games").select("*").eq("user_id", this.uid).order("position").order("app_id").range(a, b),
    );
    return rows.map((r) => ({
      appId: r.app_id,
      priority: r.priority,
      position: r.position,
      targetDate: r.target_date,
      addedAt: r.added_at,
      archivedAt: r.archived_at,
      compact: r.compact === true,
    }));
  }

  async addToJourney(appId: number) {
    const entries = await this.journey();
    const position = Math.max(-1, ...entries.map((e) => e.position)) + 1;
    check(
      await this.db
        .from("journey_games")
        .upsert({ user_id: this.uid, app_id: appId, position, archived_at: null }, { onConflict: "user_id,app_id" })
        .select("app_id"),
    );
  }

  async updateJourney(appId: number, patch: { priority?: 1 | 2 | 3; targetDate?: string | null; archived?: boolean; compact?: boolean }) {
    const values: Row = {};
    if (patch.priority) values.priority = patch.priority;
    if (patch.targetDate !== undefined) values.target_date = patch.targetDate;
    if (patch.compact !== undefined) values.compact = patch.compact;
    if (patch.archived !== undefined) values.archived_at = patch.archived ? new Date().toISOString() : null;
    check(await this.db.from("journey_games").update(values).eq("user_id", this.uid).eq("app_id", appId).select("app_id"));
  }

  async reorderJourney(appIds: number[]) {
    const known = new Set((await this.journey()).map((e) => e.appId));
    await Promise.all(
      appIds
        .filter((id) => known.has(id))
        .map(async (id, position) =>
          check(await this.db.from("journey_games").update({ position }).eq("user_id", this.uid).eq("app_id", id).select("app_id")),
        ),
    );
  }

  async removeFromJourney(appId: number) {
    check(await this.db.from("journey_games").delete().eq("user_id", this.uid).eq("app_id", appId).select("app_id"));
  }

  async completionGoals() {
    const rows = check(await this.db.from("completion_goals").select("*").eq("user_id", this.uid).order("created_at")) as Row[];
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      target: r.target,
      baseline: r.baseline,
      deadline: r.deadline,
      createdAt: r.created_at,
    }));
  }

  async addCompletionGoal(goal: { kind: "achievements" | "games"; target: number; baseline: number; deadline: string | null }) {
    if ((await this.completionGoals()).length >= 20) throw new Error("Limite de 20 metas ativas.");
    check(await this.db.from("completion_goals").insert({ ...goal, user_id: this.uid }).select("id"));
  }

  async removeCompletionGoal(id: string) {
    check(await this.db.from("completion_goals").delete().eq("id", id).eq("user_id", this.uid).select("id"));
  }
}
