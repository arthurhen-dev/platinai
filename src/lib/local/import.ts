import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "../supabase/server";
import { LOCAL_USER } from "./db";

type Row = Record<string, unknown>;

async function read(from: SupabaseClient, table: string, filter: (q: ReturnType<ReturnType<SupabaseClient["from"]>["select"]>) => typeof q, order: string[]): Promise<Row[]> {
  const rows: Row[] = [];
  for (let at = 0; ; at += 1000) {
    let query = filter(from.from(table).select("*"));
    for (const o of order) query = query.order(o);
    const { data, error } = await query.range(at, at + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data as Row[]));
    if (data.length < 1000) return rows;
  }
}

/**
 * Até a versão 0.8 os dados ficavam no Supabase da própria pessoa. Na primeira abertura depois disso,
 * tudo é copiado para este PC. Nada é apagado nem alterado de lá.
 */
export async function importOld(url: string, key: string): Promise<boolean> {
  const to = adminClient();
  const { data: mine } = await to.from("profiles").select("steam_id").eq("id", LOCAL_USER).maybeSingle();
  if (!mine || mine.steam_id) return false;

  const from = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: old, error } = await from.from("profiles").select("*").not("steam_id", "is", null).order("last_login_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!old) return false;

  const own = (table: string, order: string[]) => read(from, table, (q) => q.eq("user_id", old.id), order);
  const [games, unlocks, marks, steps, journey, goals, sessions, prefs] = await Promise.all([
    own("user_games", ["app_id"]),
    own("user_achievements", ["app_id", "api_name"]),
    own("achievement_marks", ["app_id", "api_name"]),
    own("checklist_items", ["id"]),
    own("journey_games", ["app_id"]),
    own("completion_goals", ["id"]),
    own("play_sessions", ["id"]),
    own("user_preferences", ["user_id"]),
  ]);
  const ids = games.map((g) => g.app_id as number);
  const catalog: Row[] = [];
  const achievements: Row[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const part = ids.slice(i, i + 50);
    catalog.push(...(await read(from, "games", (q) => q.in("app_id", part), ["app_id"])));
    achievements.push(...(await read(from, "achievements", (q) => q.in("app_id", part), ["app_id", "api_name"])));
  }

  const write = async (table: string, rows: Row[], key: string) => {
    for (let i = 0; i < rows.length; i += 500) {
      const { error: failed } = await to.from(table).upsert(rows.slice(i, i + 500), { onConflict: key });
      if (failed) throw new Error(`${table}: ${failed.message}`);
    }
  };
  const me = (rows: Row[]): Row[] => rows.map((r) => ({ ...r, user_id: LOCAL_USER }));
  await write("games", catalog, "app_id");
  await write("achievements", achievements, "app_id,api_name");
  await write("user_games", me(games), "user_id,app_id");
  await write("user_achievements", me(unlocks), "user_id,app_id,api_name");
  await write("achievement_marks", me(marks), "user_id,app_id,api_name");
  await write("checklist_items", me(steps), "id");
  await write("journey_games", me(journey), "user_id,app_id");
  await write("completion_goals", me(goals), "id");
  await write("user_preferences", me(prefs), "user_id");
  // As sessões não têm um código que sirva nos dois bancos: se a cópia recomeçar, elas também recomeçam.
  await to.from("play_sessions").delete().eq("user_id", LOCAL_USER);
  for (let i = 0; i < sessions.length; i += 500) {
    const { error: failed } = await to.from("play_sessions").insert(me(sessions.slice(i, i + 500)).map((s) => ({ user_id: s.user_id, app_id: s.app_id, source: s.source, started_at: s.started_at, ended_at: s.ended_at })));
    if (failed) throw new Error(`play_sessions: ${failed.message}`);
  }
  // O perfil fica por último: é ele que diz que a cópia terminou.
  const { persona_name, avatar_url, profile_public, library_public, library_synced_at, achievements_synced_at, steam_linked_at, created_at, steam_id } = old;
  const { error: failed } = await to.from("profiles").update({ persona_name, avatar_url, profile_public, library_public, library_synced_at, achievements_synced_at, steam_linked_at, created_at, steam_id }).eq("id", LOCAL_USER);
  if (failed) throw new Error(failed.message);
  return true;
}
