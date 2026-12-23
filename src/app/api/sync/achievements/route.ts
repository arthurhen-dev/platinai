import { localMode } from "@/lib/env";
import { fail, sameOrigin } from "@/lib/http";
import { allow } from "@/lib/limits";
import { getRepo } from "@/lib/session";
import { steamFailure } from "@/lib/steam/failure";
import { syncBatch } from "@/lib/steam/sync";

export const maxDuration = 60;

/** Sem parâmetros processa o próximo lote; com ?jogo=ID relê apenas aquele jogo. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const repo = await getRepo();
  if (!repo) return fail(401, "Entre na sua conta para atualizar.");
  if (repo.mode === "demo") return fail(409, "A demonstração não está ligada a uma conta Steam.", "demo");
  const only = new URL(request.url).searchParams.get("jogo");
  if (only !== null && !/^\d{1,10}$/.test(only)) return fail(400, "Jogo inválido.");
  const { id, steamId } = await repo.profile();
  if (!steamId) return fail(409, "Conecte sua Steam primeiro.", "steam");
  if (only && !localMode() && !(await allow("um-jogo", id, 20, 600))) return fail(429, "Você atualizou várias vezes seguidas. Espere alguns minutos.");
  try {
    return Response.json(await syncBatch(id, steamId, only ? Number(only) : undefined));
  } catch (error) {
    return steamFailure(error);
  }
}
