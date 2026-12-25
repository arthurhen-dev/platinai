import { localMode } from "@/lib/env";
import { fail, sameOrigin } from "@/lib/http";
import { allow } from "@/lib/limits";
import { getRepo } from "@/lib/session";
import { steamFailure } from "@/lib/steam/failure";
import { syncLibrary } from "@/lib/steam/sync";

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  if (repo.mode === "demo") return fail(409, "Atualização indisponível na demonstração.", "demo");
  const { id, steamId } = await repo.profile();
  if (!steamId) return fail(409, "Conecte sua Steam para continuar.", "steam");
  const full = new URL(request.url).searchParams.get("completa") === "1";
  if (!localMode() && !(await allow("biblioteca", id, 6, 600))) return fail(429, "Atualização recente. Aguarde alguns minutos.");
  if (full && !(await allow("reler-tudo", id, 1, 3 * 3600))) return fail(429, "A atualização completa fica disponível a cada 3 horas.");
  try {
    return Response.json(await syncLibrary(id, steamId, full, full || new URL(request.url).searchParams.get("agora") === "1"));
  } catch (error) {
    return steamFailure(error);
  }
}
