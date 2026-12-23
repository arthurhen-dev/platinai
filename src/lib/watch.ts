import "server-only";
import { allow } from "./limits";
import { getPlaying } from "./steam/api";
import { pool, syncGame } from "./steam/sync";
import { adminClient, type Admin } from "./supabase/server";

const DAY = 86_400_000;

interface GameRow {
  app_id: number;
  synced_at: string | null;
  games: { name: string; schema_synced_at: string | null; rarity_synced_at: string | null };
}

/** Marca o jogo como aberto e relê só as conquistas dele, no máximo uma vez a cada `every` segundos. */
export async function followGame(userId: string, steamId: string, appId: number, every: number, playing = true, db: Admin = adminClient()) {
  const [{ data: startedAt }, { data: row }] = await Promise.all([
    playing ? db.rpc("touch_session", { p_user: userId, p_app: appId }) : { data: null },
    db
      .from("user_games")
      .select("app_id, synced_at, games(name, schema_synced_at, rarity_synced_at)")
      .eq("user_id", userId)
      .eq("app_id", appId)
      .neq("ach_status", "none")
      .maybeSingle<GameRow>(),
  ]);
  if (row && (!row.synced_at || Date.now() - Date.parse(row.synced_at) > every * 1000)) {
    await syncGame(db, userId, steamId, appId, row.games, false);
  }
  return startedAt as string | null;
}

/**
 * Ronda de um minuto: descobre quem está jogando, registra a sessão e avisa os celulares
 * quando sai uma conquista, mesmo sem o overlay e com o app fechado.
 */
export async function runWatch(): Promise<{ people: number; playing: number } | "busy"> {
  // Se houver mais de um servidor, só um faz a ronda.
  if (!(await allow("vigia", "todos", 1, 50))) return "busy";
  const db = adminClient();
  const deadline = Date.now() + 45_000;
  const people: { id: string; steam_id: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("profiles")
      .select("id, steam_id")
      .not("steam_id", "is", null)
      .gt("last_login_at", new Date(Date.now() - 60 * DAY).toISOString())
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    people.push(...data);
    if (data.length < 1000) break;
  }

  const jobs = new Map<string, { id: string; steamId: string; appId: number; playing: boolean }>();
  for (let i = 0; i < people.length && Date.now() < deadline; i += 100) {
    const chunk = people.slice(i, i + 100);
    const playing = await getPlaying(chunk.map((p) => p.steam_id));
    for (const p of chunk) {
      const appId = playing.get(p.steam_id);
      if (appId) jobs.set(`${p.id}/${appId}`, { id: p.id, steamId: p.steam_id, appId, playing: true });
    }
  }
  const playing = jobs.size;
  // Uma última leitura de quem acabou de fechar o jogo, para não perder a conquista final.
  const { data: closed } = await db
    .from("play_sessions")
    .select("user_id, app_id")
    .eq("source", "live")
    .gt("ended_at", new Date(Date.now() - 4 * 60_000).toISOString())
    .limit(1000);
  const steamOf = new Map(people.map((p) => [p.id, p.steam_id]));
  for (const s of closed ?? []) {
    const k = `${s.user_id}/${s.app_id}`;
    const steamId = steamOf.get(s.user_id);
    if (steamId && !jobs.has(k)) jobs.set(k, { id: s.user_id, steamId, appId: s.app_id, playing: false });
  }
  await pool([...jobs.values()], 6, async (j) => {
    if (Date.now() > deadline) return;
    await followGame(j.id, j.steamId, j.appId, 45, j.playing, db).catch((error) => console.error(`Ronda: falha no app ${j.appId}`, error));
  });
  return { people: people.length, playing };
}
