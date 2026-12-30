import "server-only";
import { nameOf } from "../traducao";
import { adminClient, type Admin } from "../supabase/server";
import { sendPush, unlockMessages, type FreshUnlock } from "../push";
import { localMode } from "../env";
import { findArt } from "../arte";
import { getStore, getOwnedGames, getPlayer, getRarity, getSchema, getUnlocks, SteamError, type OwnedGame } from "./api";
import { cooling, countsHere, gamesHere, localGames, publicUnlocks } from "./local";

const DAY = 86_400_000;
const BATCH = 8;
const PARALLEL = 4;
const LOCAL_PARALLEL = 10;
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

export async function syncLibrary(userId: string, steamId: string, full: boolean, now = full): Promise<LibraryResult> {
  if (localMode()) return once("library", () => localLibrary(userId, steamId, full, now));
  const db = adminClient();
  const result = await withLock<LibraryResult>(db, userId, 60, async () => {
    const [player, games] = await Promise.all([getPlayer(steamId), getOwnedGames(steamId)]);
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
    await refreshBackdrops(db, games.slice(0, 40).map((g) => g.app_id));
    return { status: "ok", games: games.length, pending };
  });
  return result === "busy" ? { status: "busy" } : result;
}

/** No programa de PC, janela e overlay pedem a mesma leitura: a segunda espera a primeira e recebe o mesmo resultado. */
const running = ((globalThis as unknown as { platinRunning?: Map<string, Promise<unknown>> }).platinRunning ??= new Map());
function once<T>(name: string, run: () => Promise<T>): Promise<T> {
  const open = running.get(name) as Promise<T> | undefined;
  if (open) return open;
  const next = run().finally(() => running.delete(name));
  running.set(name, next);
  return next;
}

/**
 * Leitura do programa de PC: a tela não espera a Steam. Entra a lista, entra o que os arquivos deste PC já dizem
 * de cada jogo, e a conferência na Steam vem depois, em localBatch.
 */
async function localLibrary(userId: string, steamId: string, full: boolean, now: boolean): Promise<LibraryResult> {
  const db = adminClient();
  if (!now) {
    // Acabou de ser lida, no login: só continua a fila.
    const { data } = await db.from("profiles").select("library_synced_at").eq("id", userId).maybeSingle();
    if (data?.library_synced_at && Date.now() - Date.parse(data.library_synced_at) < 60_000) {
      const { count } = await db.from("user_games").select("app_id", { count: "exact", head: true }).eq("user_id", userId).eq("sync_pending", true);
      // Depois de uma atualização do programa, as imagens podem ter que ser trocadas mesmo com a lista em dia.
      const { data: mine } = await db.from("user_games").select("app_id").eq("user_id", userId).order("last_played_at", { ascending: false, nullsFirst: false }).limit(1000);
      const ids = (mine ?? []).map((g) => g.app_id as number);
      void once("art", () => refreshArt(db, ids).then(() => refreshBackdrops(db, ids)));
      return { status: "ok", games: 0, pending: count ?? 0 };
    }
  }
  const named = getPlayer(steamId)
    .then((p) => p && db.from("profiles").update({ persona_name: p.name, avatar_url: p.avatarUrl, profile_public: p.isPublic }).eq("id", userId))
    .catch(() => null);
  const games = await localGames(steamId, await knownGames(db, userId));
  if (games === null) {
    await named;
    check(await db.from("profiles").update({ library_public: false }).eq("id", userId));
    return { status: "private" };
  }
  const pending = check(await db.rpc("import_library", { p_user: userId, p_games: games, p_full: full })) as number;

  const waiting = check(await db.from("user_games").select("app_id, playtime_minutes, last_played_at").eq("user_id", userId).eq("sync_pending", true).is("synced_at", null)) as { app_id: number; playtime_minutes: number; last_played_at: string | null }[];
  if (waiting.length) {
    const ids = new Set(waiting.map((w) => w.app_id));
    const here = await gamesHere(steamId, waiting.map((w) => ({ app_id: w.app_id, played: w.playtime_minutes > 0 || w.last_played_at !== null })));
    for (let i = 0; i < here.length; i += 40) check(await db.rpc("seed_progress", { p_user: userId, p_items: here.slice(i, i + 40) }));
    const counts = (await countsHere(steamId)).filter((c) => ids.has(c.app_id));
    if (counts.length) check(await db.rpc("seed_counts", { p_user: userId, p_items: counts }));
  }
  if (pending === 0) check(await db.from("profiles").update({ achievements_synced_at: new Date().toISOString() }).eq("id", userId));
  // Imagens chegam por trás, dos jogos mais recentes para os mais antigos.
  const recent = [...games].sort((a, b) => (b.last_played ?? "").localeCompare(a.last_played ?? "") || b.playtime - a.playtime);
  const ids = recent.map((g) => g.app_id);
  const shown = refreshArt(db, ids.slice(0, 50));
  void once("art", () => shown.then(() => refreshBackdrops(db, ids.slice(0, 50))).then(() => refreshArt(db, ids.slice(50))).then(() => refreshBackdrops(db, ids.slice(50))));
  // O nome e as capas que aparecem primeiro valem uma espera curta; mais que isso, não.
  await Promise.race([Promise.all([named, shown]), new Promise((done) => setTimeout(done, 1500))]);
  return { status: "ok", games: games.length, pending };
}

/** Cada chamada trabalha por pouco tempo e devolve o que falta, para a tela ir se completando. */
const BUDGET = 2500;
async function localBatch(userId: string, steamId: string): Promise<BatchResult> {
  const db = adminClient();
  const out: BatchResult = { status: "ok", processed: 0, remaining: 0, completed: [], privateGames: 0, failed: 0 };
  const rows = check(
    await db.from("user_games").select("app_id, playtime_minutes, last_played_at, total_count, games(name, schema_synced_at, rarity_synced_at)").eq("user_id", userId).eq("owned", true).eq("sync_pending", true),
  ) as unknown as { app_id: number; playtime_minutes: number; last_played_at: string | null; total_count: number; games: { name: string; schema_synced_at: string | null; rarity_synced_at: string | null } }[];
  // Primeiro os jogados que ainda estão sem número, depois a conferência dos que já têm, por fim os nunca abertos.
  const rank = (r: (typeof rows)[number]) => (r.playtime_minutes === 0 && !r.last_played_at ? 2 : r.total_count === 0 ? 0 : 1);
  rows.sort((a, b) => rank(a) - rank(b) || (b.last_played_at ?? "").localeCompare(a.last_played_at ?? "") || b.playtime_minutes - a.playtime_minutes);
  const next = rows.slice(0, 120);
  const blank = next.length ? check(await db.from("achievements").select("app_id").in("app_id", next.map((r) => r.app_id)).eq("hidden", true).is("description", null)) : [];
  const incomplete = new Set((blank ?? []).map((r) => r.app_id as number));

  const end = Date.now() + BUDGET;
  await pool(next, LOCAL_PARALLEL, async (row) => {
    if (Date.now() > end) return;
    try {
      const status = await syncGame(db, userId, steamId, row.app_id, incomplete.has(row.app_id) ? { ...row.games, schema_synced_at: null } : row.games, false);
      out.processed++;
      if (status === "completed") out.completed.push(row.games.name);
      if (status === "private") out.privateGames++;
      if (status === "error") out.failed++;
    } catch (error) {
      // A Steam pediu calma: este jogo continua na fila e os que não dependem dela seguem.
      if (!(error instanceof SteamError)) throw error;
    }
  });
  out.remaining = rows.length - out.processed;
  if (out.remaining === 0) {
    check(await db.from("profiles").update({ achievements_synced_at: new Date().toISOString() }).eq("id", userId));
    const art = running.get("art");
    if (art) {
      await Promise.race([art, new Promise((done) => setTimeout(done, BUDGET))]);
      out.more = true;
    }
  } else if (out.processed === 0) out.wait = Math.max(3, Math.ceil(cooling() / 1000));
  return out;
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
async function localUnlocks(db: Admin, userId: string, steamId: string, appId: number, first: boolean) {
  const [{ data: game }, { data: mine }] = await Promise.all([
    db.from("user_games").select("playtime_minutes, last_played_at, unlocked_count").eq("user_id", userId).eq("app_id", appId).maybeSingle(),
    db.from("user_achievements").select("api_name, unlocked_at").eq("user_id", userId).eq("app_id", appId).gte("unlocked_at", new Date(Date.now() - DAY).toISOString()),
  ]);
  const found = await publicUnlocks(steamId, appId, Boolean(game && (game.playtime_minutes || game.last_played_at || game.unlocked_count)), { lastPlayed: game?.last_played_at ?? null, first, had: Boolean(game?.unlocked_count) });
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

/** De tempos em tempos a Steam troca o endereço das capas, e o antigo para de funcionar. */
const ART_DAYS = 7;

async function refreshArt(db: Admin, appIds: number[]) {
  const old = new Date(Date.now() - ART_DAYS * DAY).toISOString();
  try {
    const missing: number[] = [];
    for (let i = 0; i < appIds.length; i += 300) {
      const rows = check(await db.from("games").select("app_id").or(`art_synced_at.is.null,art_synced_at.lt.${old},tags.eq.{}`).in("app_id", appIds.slice(i, i + 300)));
      missing.push(...(rows ?? []).map((r) => r.app_id as number));
    }
    const chunks: number[][] = [];
    for (let i = 0; i < Math.min(missing.length, 1000); i += 50) chunks.push(missing.slice(i, i + 50));
    await pool(chunks, PARALLEL, async (ids) => {
      const art = await getStore(ids);
      const now = new Date().toISOString();
      await Promise.all(art.map(({ app_id, cover_url, header_url, hero_url, tags }) => db.from("games").update({ cover_url, header_url, hero_url, tags, art_synced_at: now }).eq("app_id", app_id)));
      // Jogos que saíram da loja não voltam na resposta: marca para não perguntar de novo a cada abertura.
      const gone = ids.filter((id) => !art.some((a) => a.app_id === id));
      if (art.length && gone.length) await db.from("games").update({ art_synced_at: now }).in("app_id", gone);
    });
  } catch {
    // Capas são um extra; nunca interrompem a sincronização.
  }
}

/** Troca o fundo de cada jogo pela arte de divulgação em 4K, por trás, um pouco por vez. */
async function refreshBackdrops(db: Admin, appIds: number[]) {
  try {
    for (let i = 0; i < appIds.length; i += 300) {
      const rows = (check(await db.from("games").select("app_id, name, hero_url").is("wide_url", null).in("app_id", appIds.slice(i, i + 300))) ?? []) as { app_id: number; name: string; hero_url: string | null }[];
      const order = new Map(appIds.map((id, at) => [id, at]));
      rows.sort((a, b) => order.get(a.app_id)! - order.get(b.app_id)!);
      let down = 0;
      await pool(rows, PARALLEL, async (g) => {
        // Sem resposta algumas vezes seguidas: para e tenta na próxima abertura.
        if (down > 5) return;
        const wide_url = await findArt({ appId: g.app_id, name: g.name, heroUrl: g.hero_url });
        if (wide_url === null) down++;
        else await db.from("games").update({ wide_url }).eq("app_id", g.app_id);
      });
    }
  } catch {
    // Sem a arte, fica a imagem da Steam.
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
  /** Jogos prontos, mas ainda há imagens chegando. */
  more?: boolean;
  /** Segundos até valer a pena pedir de novo. */
  wait?: number;
}

/** Processa um lote curto por chamada, para caber no tempo limite de hospedagens serverless. */
export async function syncBatch(userId: string, steamId: string, onlyApp?: number): Promise<BatchResult> {
  if (localMode() && onlyApp === undefined) return once("batch", () => localBatch(userId, steamId));
  const db = adminClient();
  const empty = { processed: 0, remaining: 0, completed: [], privateGames: 0, failed: 0 };
  const work = async () => {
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
  };
  // No PC, o jogo que a pessoa abriu não espera a leitura dos outros.
  if (localMode()) return once(`game/${onlyApp}`, work);
  const result = await withLock<BatchResult>(db, userId, 90, work);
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
    const row = (await apply("ok", await (localMode() ? localUnlocks(db, userId, steamId, appId, force) : getUnlocks(steamId, appId))))?.[0];
    if (row?.fresh.length) await sendPush(userId, unlockMessages({ appId, name: game.name, unlocked: row.unlocked, total: row.total }, row.fresh.map((f) => ({ ...f, name: nameOf(appId, f.api_name, f.name) }))));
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
