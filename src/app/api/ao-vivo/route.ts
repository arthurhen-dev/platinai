import { z } from "zod";
import { fail, sameOrigin } from "@/lib/http";
import { allow } from "@/lib/limits";
import { getRepo } from "@/lib/session";
import { SteamError } from "@/lib/steam/api";
import { localMode } from "@/lib/env";
import { recordUnlock } from "@/lib/steam/sync";
import { followGame } from "@/lib/watch";

const input = z.object({ appId: z.number().int().positive(), since: z.iso.datetime(), expect: z.string().max(200).optional() });

/**
 * O overlay chama enquanto o jogo está aberto: registra a sessão e devolve as conquistas novas.
 * Com `expect`, ele acabou de ver uma conquista no PC e pede para conferir na Steam sem esperar o intervalo normal.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "Solicitação inválida.");
  const { appId } = parsed.data;
  // Nunca olha mais de um dia para trás.
  const since = new Date(Math.max(Date.parse(parsed.data.since), Date.now() - 86_400_000)).toISOString();

  let startedAt: string | null = null;
  if (repo.mode === "steam") {
    const { id, steamId } = await repo.profile();
    if (!steamId) return fail(409, "Conecte sua Steam para continuar.", "steam");
    if (!(await allow("ao-vivo", id, 40, 60))) return fail(429, "Muitas solicitações. Aguarde um momento.");
    try {
      if (parsed.data.expect && localMode()) await recordUnlock(id, appId, parsed.data.expect);
      startedAt = await followGame(id, steamId, appId, parsed.data.expect ? 3 : 12);
    } catch (error) {
      // Sem a Steam agora, ainda dá para mostrar o que já está salvo.
      if (!(error instanceof SteamError)) throw error;
    }
  }
  const [game, recent] = await Promise.all([repo.game(appId), repo.recentUnlocks(20)]);
  return Response.json({
    startedAt,
    game: game && { name: game.name, unlocked: game.unlocked, total: game.total },
    unlocks: repo.mode === "steam" ? recent.filter((u) => u.appId === appId && u.unlockedAt && Date.parse(u.unlockedAt) >= Date.parse(since)) : [],
  });
}
