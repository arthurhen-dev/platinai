import "server-only";
import { adminClient, type Admin } from "../supabase/server";
import { sendPush, unlockMessages, type FreshUnlock } from "../push";
import { localMode } from "../env";
import { getStore, getOwnedGames, getPlayer, getRarity, getSchema, getUnlocks, SteamError, type OwnedGame } from "./api";
import { localGames, publicUnlocks } from "./local";

const DAY = 86_400_000;
const BATCH = 8;
const PARALLEL = 4;
const stale = (iso: string | null, days: number) => !iso || Date.now() - Date.parse(iso) > days * DAY;

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export type LibraryResult = { status: "ok"; games: number; pending: number } | { status: "private" } | { status: "busy" };

async function withLock<T>(db: Admin, userId: string, seconds: number, run: () => Promise<T>): Promise<T | "busy"> {
  const free = check(await db.rpc("try_sync_lock", { p_user: userId, p_seconds: seconds }));
  if (!free) return "busy";
  try {
    return await run();
  } finally {
    await db.from("profiles").update({ sync_locked_until: null }).eq("id", userId);
  }
}

export async function syncLibrary(userId: string, steamId: string, full: boolean): Promise<LibraryResult> {
  const db = adminClient();
  const result = await withLock<LibraryResult>(db, userId, 60, async () => {
    const [player, games] = await Promise.all([getPlayer(steamId), localMode() ? knownGames(db, userId).then((known) => localGames(steamId, known)) : getOwnedGames(steamId)]);
    if (player) {
      check(
        await db
          .from("profiles")
          .update({
            persona_name: player.name,
            avatar_url: player.avatarUrl,
            profile_public: player.isPublic,
            library_public: games !== null,
            last_login_at: new Date().toISOString(),
          })
          .eq("id", userId),
      );
    }
    // Biblioteca privada: mantém o que já foi importado e avisa o usuário.
    if (games === null) return { status: "private" };
    const pending = check(await db.rpc("import_library", { p_user: userId, p_games: games, p_full: full })) as number;
    await refreshArt(db, games.map((g) => g.app_id));
    return { status: "ok", games: games.length, pending };
  });
  return result === "busy" ? { status: "busy" } : result;
}

/** Jogos que o app já conhece: uma lista nova e incompleta nunca some com nenhum deles. */
async function knownGames(db: Admin, userId: string): Promise<OwnedGame[]> {
  const rows = check(await db.from("user_games").select("app_id, playtime_minutes, playtime_2weeks, last_played_at, ach_status, games(name, icon_url)").eq("user_id", userId).eq("owned", true)) as unknown as {
    app_id: number;
    playtime_minutes: number;
    playtime_2weeks: number;
    last_played_at: string | null;
    ach_status: string;
    games: { name: string; icon_url: string | null };
  }[];
  return rows.map((r) => ({ app_id: r.app_id, name: r.games.name, icon_url: r.games.icon_url, playtime: r.playtime_minutes, playtime_2weeks: r.playtime_2weeks, last_played: r.last_played_at, has_stats: r.ach_status !== "none" }));
}

/**
 * Conquistas feitas, sem chave de API. A página da Steam pode demorar a mostrar as mais novas,
 * então as que este PC viu no último dia continuam valendo.
 */
async function localUnlocks(db: Admin, userId: string, steamId: string, appId: number) {
  const [{ data: game }, { data: mine }] = await Promise.all([
    db.from("user_games").select("playtime_minutes, last_played_at, unlocked_count").eq("user_id", userId).eq("app_id", appId).maybeSingle(),
    db.from("user_achievements").select("api_name, unlocked_at").eq("user_id", userId).eq("app_id", appId).gte("unlocked_at", new Date(Date.now() - DAY).toISOString()),
  ]);
  const found = await publicUnlocks(steamId, appId, Boolean(game && (game.playtime_minutes || game.last_played_at || game.unlocked_count)));
  const names = new Set(found.map((f) => f.api_name));
  return [...found, ...((mine ?? []) as { api_name: string; unlocked_at: string }[]).filter((m) => !names.has(m.api_name))];
}

/** O programa viu a Steam gravar esta conquista agora mesmo, neste PC. */
export async function recordUnlock(userId: string, appId: number, apiName: string) {
  const db = adminClient();
  const [{ data: exists }, { data: mine }] = await Promise.all([
    db.from("achievements").select("api_name").eq("app_id", appId).eq("api_name", apiName).maybeSingle(),
    db.from("user_achievements").select("api_name, unlocked_at").eq("user_id", userId).eq("app_id", appId),
  ]);
  const done = (mine ?? []) as { api_name: string; unlocked_at: string | null }[];
  if (!exists || done.some((d) => d.api_name === apiName)) return;
  check(await db.rpc("apply_progress", { p_user: userId, p_app: appId, p_status: "ok", p_unlocks: [...done, { api_name: apiName, unlocked_at: new Date().toISOString() }] }));
}

async function refreshArt(db: Admin, appIds: number[]) {
  try {
    const missing: number[] = [];
    for (let i = 0; i < appIds.length; i += 300) {
      const rows = check(await db.from("games").select("app_id").or("art_synced_at.is.null,tags.eq.{},wide_url.is.null").in("app_id", appIds.slice(i, i + 300)));
      missing.push(...(rows ?? []).map((r) => r.app_id as number));
    }
    const chunks: number[][] = [];
    for (let i = 0; i < Math.min(missing.length, 1000); i += 50) chunks.push(missing.slice(i, i + 50));
    await pool(chunks, PARALLEL, async (ids) => {
      const art = await getStore(ids);
      const now = new Date().toISOString();
      await Promise.all(art.map(({ app_id, cover_url, header_url, hero_url, wide_url, tags }) => db.from("games").update({ cover_url, header_url, hero_url, wide_url, tags, art_synced_at: now }).eq("app_id", app_id)));
      // Jogos que saíram da loja não voltam na resposta: marca para não perguntar de novo a cada abertura.
      const gone = ids.filter((id) => !art.some((a) => a.app_id === id));
      if (art.length && gone.length) await db.from("games").update({ wide_url: "" }).in("app_id", gone);
    });
  } catch {
    // Capas são um extra; nunca interrompem a sincronização.
  }
}

export async function pool<T>(items: T[], size: number, run: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item);
    }),
  );
}

export interface BatchResult {
  status: "ok" | "busy";
  processed: number;
  remaining: number;
  completed: string[];
  privateGames: number;
  failed: number;
}

/** Processa um lote curto por chamada, para caber no tempo limite de hospedagens serverless. */
export async function syncBatch(userId: string, steamId: string, onlyApp?: number): Promise<BatchResult> {
  const db = adminClient();
  const empty = { processed: 0, remaining: 0, completed: [], privateGames: 0, failed: 0 };
  const result = await withLock<BatchResult>(db, userId, 90, async () => {
    let query = db.from("user_games").select("app_id, games(name, schema_synced_at, rarity_synced_at)").eq("user_id", userId).eq("owned", true);
    query = onlyApp
      ? query.eq("app_id", onlyApp)
      : query.eq("sync_pending", true).order("last_played_at", { ascending: false, nullsFirst: false }).order("app_id").limit(BATCH);
    const rows = check(await query) as unknown as {
      app_id: number;
      games: { name: string; schema_synced_at: string | null; rarity_synced_at: string | null };
    }[];

    // Ocultas ainda sem descrição: vale ler o jogo de novo, mesmo que a leitura seja recente.
    const blank = check(
      await db.from("achievements").select("app_id").in("app_id", rows.map((r) => r.app_id)).eq("hidden", true).is("description", null),
    );
    const incomplete = new Set((blank ?? []).map((r) => r.app_id as number));

    const out: BatchResult = { status: "ok", ...empty, completed: [] };
    await pool(rows, PARALLEL, async (row) => {
      const status = await syncGame(db, userId, steamId, row.app_id, incomplete.has(row.app_id) ? { ...row.games, schema_synced_at: null } : row.games, Boolean(onlyApp));
      out.processed++;
      if (status === "completed") out.completed.push(row.games.name);
      if (status === "private") out.privateGames++;
      if (status === "error") out.failed++;
    });

    const { count } = await db
      .from("user_games")
      .select("app_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("sync_pending", true);
    out.remaining = count ?? 0;
    if (out.remaining === 0) {
      await db.from("profiles").update({ achievements_synced_at: new Date().toISOString() }).eq("id", userId);
    }
    return out;
  });
  return result === "busy" ? { status: "busy", ...empty } : result;
}

/** Lê um jogo na Steam, grava o progresso e avisa os celulares do que é novo. */
export async function syncGame(
  db: Admin,
  userId: string,
  steamId: string,
  appId: number,
  game: { name: string; schema_synced_at: string | null; rarity_synced_at: string | null },
  force: boolean,
): Promise<"ok" | "completed" | "private" | "none" | "error"> {
  const apply = async (status: string, unlocks: unknown[] = []) =>
    check(await db.rpc("apply_progress", { p_user: userId, p_app: appId, p_status: status, p_unlocks: unlocks })) as
      | { unlocked: number; total: number; just_completed: boolean; fresh: FreshUnlock[] }[]
      | null;
  try {
    if (force || stale(game.schema_synced_at, 7)) {
      check(await db.rpc("save_schema", { p_app: appId, p_items: await getSchema(appId) }));
    }
    if (force || stale(game.rarity_synced_at, 3)) {
      // Raridade é opcional: alguns jogos não a publicam.
      const rarity = await getRarity(appId).catch(() => []);
      if (rarity.length) check(await db.rpc("save_rarity", { p_app: appId, p_items: rarity }));
    }
    const row = (await apply("ok", await (localMode() ? localUnlocks(db, userId, steamId, appId) : getUnlocks(steamId, appId))))?.[0];
    if (row?.fresh.length) await sendPush(userId, unlockMessages({ appId, name: game.name, unlocked: row.unlocked, total: row.total }, row.fresh));
    return row?.just_completed ? "completed" : "ok";
  } catch (error) {
    if (error instanceof SteamError) {
      // Chave inválida e limite de uso afetam todos os jogos: interrompe e mostra a causa.
      if (error.kind === "key" || error.kind === "rate_limit") throw error;
      if (error.kind === "private") return await apply("private"), "private";
      if (error.kind === "no_stats") return await apply("none"), "none";
    } else {
      console.error(`Falha ao sincronizar o app ${appId}`, error);
    }
    await apply("error");
    return "error";
  }
}
