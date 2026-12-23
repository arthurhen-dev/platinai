import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const base = mkdtempSync(path.join(tmpdir(), "platin-quick-"));
const steam = path.join(base, "steam");
const stats = path.join(steam, "appcache", "stats");
const ID = "76561198000000001";
const ACC = 39734273;
vi.stubEnv("LOCAL_DIR", path.join(base, "app"));
vi.stubEnv("LOCAL_SECRET", "s");
vi.stubEnv("STEAM_DIR", steam);

type Tree = { [k: string]: Tree | string | number };
const enc = (v: Tree): Buffer =>
  Buffer.concat([
    ...Object.entries(v).flatMap(([k, x]) => {
      const key = Buffer.from(`${k}\0`);
      if (typeof x === "object") return [Buffer.from([0]), key, enc(x)];
      if (typeof x === "string") return [Buffer.from([1]), key, Buffer.from(`${x}\0`)];
      const n = Buffer.alloc(4);
      n.writeInt32LE(x | 0);
      return [Buffer.from([2]), key, n];
    }),
    Buffer.from([8]),
  ]);
const schema = (app: number, n: number) => {
  const bits = Object.fromEntries(Array.from({ length: n }, (_, k) => [k, { name: `A${k}`, display: { name: { brazilian: `Conquista ${k}` }, desc: { brazilian: k === 1 ? "" : "faça" }, hidden: k === 1 ? "1" : "0", icon: "a.jpg", icon_gray: "b.jpg" } }]));
  writeFileSync(path.join(stats, `UserGameStatsSchema_${app}.bin`), enc({ [app]: { stats: { 1: { type: "4", bits } } } }));
};
const mine = (app: number, data: number, times: Tree, at = Date.now()) => {
  const file = path.join(stats, `UserGameStats_${ACC}_${app}.bin`);
  writeFileSync(file, enc({ cache: { crc: 1, 1: { data, AchievementTimes: times } } }));
  utimesSync(file, at / 1000, at / 1000);
};

const calls: string[] = [];
const latency = 5;
let limited = 0;
const xml = (names: string[]) => `<playerstats><achievements>${names.map((n) => `<achievement closed="1"><apiname><![CDATA[${n.toLowerCase()}]]></apiname><unlockTimestamp>1700000000</unlockTimestamp></achievement>`).join("")}</achievements></playerstats>`;
vi.stubGlobal("fetch", async (input: string | URL) => {
  const url = new URL(String(input));
  calls.push(url.pathname + (url.searchParams.get("appid") ? `?${url.searchParams.get("appid")}` : ""));
  await new Promise((r) => setTimeout(r, latency));
  if (url.pathname.includes("GetGameAchievements"))
    return Response.json({ response: { achievements: Array.from({ length: 3 }, (_, k) => ({ internal_name: `A${k}`, localized_name: `Oficial ${k}`, localized_desc: "d", icon: "a.jpg", icon_gray: "b.jpg", hidden: k === 1, player_percent_unlocked: "10" })) } });
  if (url.pathname.includes("/achievements/")) {
    if (limited > 0) {
      limited--;
      return new Response("", { status: 429 });
    }
    return new Response(xml(["A0", "A2"]));
  }
  if (url.pathname.startsWith("/profiles/")) return new Response(`<profile><steamID64>${ID}</steamID64><steamID><![CDATA[Fulana]]></steamID><privacyState>public</privacyState></profile>`);
  return Response.json({ response: {} });
});

mkdirSync(stats, { recursive: true });
mkdirSync(path.join(base, "app"), { recursive: true });
const { syncLibrary, syncBatch } = await import("@/lib/steam/sync");
const { adminClient } = await import("@/lib/supabase/server");
const { LOCAL_USER: me, localDb } = await import("@/lib/local/db");
afterAll(async () => {
  await (await localDb(path.join(base, "app"))).close();
  rmSync(base, { recursive: true, force: true });
});
beforeEach(() => void calls.splice(0));

const day = 86_400;
const now = Math.floor(Date.now() / 1000);
const games = [
  { appId: 10, name: "Neste PC", playtime: 60, recent: 0, last: now - 5 * day },
  { appId: 20, name: "Completo neste PC", playtime: 60, recent: 0, last: now - 6 * day },
  { appId: 30, name: "Jogado em outro PC depois", playtime: 60, recent: 0, last: now - day },
  { appId: 40, name: "Só no resumo", playtime: 60, recent: 0, last: now - 7 * day },
  { appId: 50, name: "Jogado e desconhecido", playtime: 60, recent: 0, last: now - 8 * day },
  { appId: 60, name: "Nunca aberto", playtime: 0, recent: 0, last: 0 },
];
const row = async (app: number) => (await adminClient().from("user_games").select("*").eq("app_id", app).single()).data!;
const pages = () => calls.filter((c) => c.includes("/achievements/")).length;

describe("primeira leitura sem espera", () => {
  it("mostra o que este PC já sabe sem perguntar jogo por jogo à Steam", async () => {
    schema(10, 3);
    schema(20, 3);
    schema(30, 3);
    schema(60, 3);
    mine(10, 1, { 0: now - 9 * day });
    mine(20, 7, { 0: now - 9 * day, 1: now - 8 * day, 2: now - 7 * day });
    mine(30, 1, { 0: now - 9 * day }, Date.now() - 3 * day * 1000);
    writeFileSync(path.join(base, "app", "biblioteca.json"), JSON.stringify({ steamId: ID, games, progress: [{ appId: 40, unlocked: 2, total: 3 }, { appId: 10, unlocked: 0, total: 3 }] }));
    const r = await syncLibrary(me, ID, false, true);
    expect(r).toEqual({ status: "ok", games: 6, pending: 6 });
    expect(pages()).toBe(0);
    expect(calls.some((c) => c.includes("GetGameAchievements"))).toBe(false);
    expect(await row(10)).toMatchObject({ unlocked_count: 1, total_count: 3, provisional: true, sync_pending: true });
    expect(await row(20)).toMatchObject({ unlocked_count: 3, total_count: 3, provisional: true });
    expect((await row(20)).celebrated_at).not.toBeNull();
    expect(await row(40)).toMatchObject({ unlocked_count: 2, total_count: 3, ach_status: "pending" });
    expect(await row(50)).toMatchObject({ total_count: 0, provisional: false });
    expect(await row(60)).toMatchObject({ unlocked_count: 0, total_count: 3 });
    const { data } = await adminClient().from("achievements").select("display_name, hidden, icon_gray_url").eq("app_id", 10).order("position");
    expect(data![1]).toMatchObject({ display_name: "Conquista 1", hidden: true });
    expect(data![0].icon_gray_url).toContain("/10/b.jpg");
  }, 60_000);

  it("janela e overlay dividem a mesma leitura, e só vai à Steam quem precisa", async () => {
    const [a, b] = await Promise.all([syncBatch(me, ID), syncBatch(me, ID)]);
    expect(a).toBe(b);
    expect(a.remaining).toBe(0);
    // 10 e 20 têm arquivo mais novo que a última partida; o 60 nunca foi aberto.
    expect(pages()).toBe(3);
    expect(await row(10)).toMatchObject({ unlocked_count: 1, provisional: false, sync_pending: false });
    expect(await row(30)).toMatchObject({ unlocked_count: 2, provisional: false });
    expect(await row(40)).toMatchObject({ unlocked_count: 2, total_count: 3, ach_status: "ok" });
    expect(await row(60)).toMatchObject({ unlocked_count: 0, total_count: 3, ach_status: "ok" });
    // Completo desde antes: sem comemoração nem jogo "recém-platinado", e com a data certa.
    expect(a.completed).toEqual([]);
    expect(Date.parse((await row(20)).completed_at)).toBe((now - 7 * day) * 1000);
    const { data } = await adminClient().from("achievements").select("display_name, global_percent").eq("app_id", 10).order("position");
    expect(data![0]).toEqual({ display_name: "Oficial 0", global_percent: 10 });
    expect((await adminClient().from("profiles").select("persona_name").eq("id", me).single()).data!.persona_name).toBe("Fulana");
  });

  it("quando a Steam pede calma, nada some da tela e a fila continua depois", async () => {
    await syncLibrary(me, ID, true, true);
    limited = 1;
    const r = await syncBatch(me, ID);
    expect(r.remaining).toBeGreaterThan(0);
    expect(r.failed).toBe(0);
    expect(await row(30)).toMatchObject({ unlocked_count: 2, total_count: 3, ach_status: "ok" });
    const again = await syncBatch(me, ID);
    expect(again.processed).toBe(0);
    expect(again.wait).toBeGreaterThan(3);
    // Quem abre o jogo passa na frente mesmo assim.
    expect(await syncBatch(me, ID, 30)).toMatchObject({ processed: 1, failed: 0 });
  }, 20_000);

  it("reaberto logo depois do login, não importa tudo outra vez", async () => {
    calls.splice(0);
    expect(await syncLibrary(me, ID, false)).toMatchObject({ status: "ok", games: 0 });
    expect(calls).toEqual([]);
  });
});
