import { createClient } from "@supabase/supabase-js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { LOCAL_USER as me, localDb } from "@/lib/local/db";
import { localFetch } from "@/lib/local/rest";

const dir = mkdtempSync(path.join(tmpdir(), "platin-"));
const db = createClient("http://localhost", "local", { global: { fetch: localFetch(dir) }, auth: { persistSession: false } });
afterAll(async () => {
  await (await localDb(dir)).close();
  rmSync(dir, { recursive: true, force: true });
});
const ok = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
  return data!;
};
const lib = (id: number, minutes: number) => ({ app_id: id, name: `Jogo ${id}`, icon_url: null, playtime: minutes, playtime_2weeks: 0, last_played: "2026-12-01T10:00:00.000Z", has_stats: true });

describe("banco local com o cliente do Supabase", () => {
  it("cria a estrutura e o perfil", async () => {
    const p = ok(await db.from("profiles").select("*").eq("id", me).single());
    expect(p.persona_name).toBe("Jogador");
    expect(p.steam_id).toBeNull();
  }, 60_000);
  it("importa a biblioteca, grava conquistas e progresso", async () => {
    expect(ok(await db.rpc("import_library", { p_user: me, p_games: [lib(10, 60), lib(20, 0)], p_full: false }))).toBe(2);
    await db.rpc("save_schema", { p_app: 10, p_items: ["A,1", 'B"2', "C"].map((api_name, position) => ({ api_name, display_name: api_name, description: null, hidden: position === 1, icon_url: null, icon_gray_url: null, position })) });
    await db.rpc("save_rarity", { p_app: 10, p_items: [{ name: "A,1", percent: 12.5 }] });
    const [r] = ok(await db.rpc("apply_progress", { p_user: me, p_app: 10, p_status: "ok", p_unlocks: [{ api_name: "A,1", unlocked_at: "2026-12-01T10:00:00.000Z" }] }));
    expect(r).toMatchObject({ unlocked: 1, total: 3, just_completed: false });
    expect(ok(await db.rpc("unlocks_by_month"))).toEqual([{ month: "2026-12", total: 1 }]);
  });
  it("lê com ligação, filtros, ordem, contagem e página", async () => {
    const rows = ok(await db.from("user_games").select("app_id, playtime_minutes, games(name, tags)").eq("user_id", me).order("last_played_at", { ascending: false, nullsFirst: false }).order("app_id").range(0, 0));
    expect(rows).toEqual([{ app_id: 10, playtime_minutes: 60, games: { name: "Jogo 10", tags: [] } }]);
    expect(ok(await db.from("achievements").select("api_name").in("api_name", ["A,1", 'B"2']).order("api_name"))).toHaveLength(2);
    expect(ok(await db.from("achievements").select("api_name").eq("hidden", true).is("description", null))).toEqual([{ api_name: 'B"2' }]);
    expect(ok(await db.from("achievements").select("api_name").not("global_percent", "is", null))).toEqual([{ api_name: "A,1" }]);
    expect(ok(await db.from("games").select("app_id").or("art_synced_at.is.null,tags.eq.{},wide_url.is.null").in("app_id", [10, 20, 30]))).toHaveLength(2);
    expect(ok(await db.from("games").select("app_id").in("app_id", []))).toEqual([]);
    const { count } = await db.from("user_games").select("app_id", { count: "exact", head: true }).eq("sync_pending", true);
    expect(count).toBe(1);
    expect((await db.from("games").select("name").eq("app_id", 999).maybeSingle()).data).toBeNull();
    const s = ok(await db.from("unlock_feed").select("*").eq("user_id", me));
    expect(s[0]).toMatchObject({ api_name: "A,1", game_name: "Jogo 10", global_percent: 12.5 });
  });
  it("grava, troca e apaga", async () => {
    const mark = { user_id: me, app_id: 10, api_name: "A,1", is_goal: true };
    ok(await db.from("achievement_marks").upsert(mark).select("api_name"));
    ok(await db.from("achievement_marks").upsert({ ...mark, is_goal: false, missable: true }).select("api_name"));
    expect(ok(await db.from("achievement_marks").select("is_goal, missable"))).toEqual([{ is_goal: false, missable: true }]);
    const steps = ok(await db.from("checklist_items").insert(["um", "dois; drop table games"].map((body, position) => ({ user_id: me, app_id: 10, api_name: "C", body, position }))).select("id, body"));
    expect(steps).toHaveLength(2);
    expect(ok(await db.from("checklist_items").update({ done: true }).eq("id", steps[0].id).select("done"))).toEqual([{ done: true }]);
    expect(ok(await db.from("checklist_items").delete().eq("id", steps[1].id).select("id"))).toEqual([{ id: steps[1].id }]);
    await db.from("games").update({ tags: ["RPG", "Ação, aventura"], wide_url: "" }).eq("app_id", 20);
    expect(ok(await db.from("games").select("tags").eq("app_id", 20).single())!.tags).toEqual(["RPG", "Ação, aventura"]);
    ok(await db.from("journey_games").upsert({ user_id: me, app_id: 10, position: 0, archived_at: null }, { onConflict: "user_id,app_id" }).select("app_id"));
    expect((await db.from("profiles").upsert({ id: me }, { onConflict: "id", ignoreDuplicates: true })).error).toBeNull();
  });
  it("sessões, limites e erros iguais aos do Supabase", async () => {
    expect(ok(await db.rpc("touch_session", { p_user: me, p_app: 10 }))).toMatch(/^2\d{3}-/);
    expect(ok(await db.from("play_sessions").select("app_id, source, user_games(games(name))"))).toEqual([{ app_id: 10, source: "live", user_games: { games: { name: "Jogo 10" } } }]);
    expect([ok(await db.rpc("hit_limit", { p_key: "x", p_max: 1, p_seconds: 60 })), ok(await db.rpc("hit_limit", { p_key: "x", p_max: 1, p_seconds: 60 }))]).toEqual([true, false]);
    expect((await db.from("games").insert({ app_id: 10, name: "x" })).error?.code).toBe("23505");
    expect((await db.from("naoexiste").select("*")).error?.message).toContain("desconhecida");
    expect((await db.from("games").select('name"; drop table games; --')).error).not.toBeNull();
    expect((await db.from("games").delete()).error).not.toBeNull();
  });
});
