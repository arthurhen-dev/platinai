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
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  if (repo.mode === "demo") return fail(409, "Atualização indisponível na demonstração.", "demo");
  const only = new URL(request.url).searchParams.get("jogo");
  if (only !== null && !/^\d{1,10}$/.test(only)) return fail(400, "Jogo inválido.");
  const { id, steamId } = await repo.profile();
  if (!steamId) return fail(409, "Conecte sua Steam para continuar.", "steam");
  if (only && !localMode() && !(await allow("um-jogo", id, 20, 600))) return fail(429, "Muitas atualizações seguidas. Aguarde alguns minutos.");
  try {
    return Response.json(await syncBatch(id, steamId, only ? Number(only) : undefined));
  } catch (error) {
    return steamFailure(error);
  }
}
