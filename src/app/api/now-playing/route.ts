import { toPlaying } from "@/lib/playing";
import { getRepo } from "@/lib/session";
import { localMode } from "@/lib/env";
import { getPlaying } from "@/lib/steam/api";
import { adminClient } from "@/lib/supabase/server";

const TTL = 30_000;
// Várias abas e aparelhos da mesma pessoa não multiplicam as consultas à Steam.
const recent = new Map<string, { at: number; appId: number | null }>();

async function playing(id: string, steamId: string) {
  if (localMode()) {
    // O próprio programa registra a sessão a cada meio minuto enquanto o jogo está aberto.
    const { data } = await adminClient().from("play_sessions").select("app_id").eq("user_id", id).eq("source", "live").gt("ended_at", new Date(Date.now() - 75_000).toISOString()).order("ended_at", { ascending: false }).limit(1);
    return (data?.[0]?.app_id as number | undefined) ?? null;
  }
  const hit = recent.get(id);
  if (hit && Date.now() - hit.at < TTL) return hit.appId;
  if (recent.size > 5000) recent.clear();
  const appId = await getPlaying([steamId]).then(
    (m) => m.get(steamId) ?? null,
    () => null,
  );
  recent.set(id, { at: Date.now(), appId });
  return appId;
}

/** Jogo aberto agora segundo a Steam, com o que falta nele. */
export async function GET() {
  const repo = await getRepo();
  if (!repo) return Response.json({ appId: null }, { status: 401 });
  const { id, steamId } = await repo.profile();
  const appId = repo.mode === "demo" ? 900001 : steamId ? await playing(id, steamId) : null;
  const game = appId ? await repo.game(appId) : null;
  if (!game) return Response.json({ appId, name: null });
  return Response.json(toPlaying(game, ...(await Promise.all([repo.achievements(game.appId), repo.platinumGuide(game.appId)]))));
}
