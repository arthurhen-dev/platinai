import { fail, fromCron } from "@/lib/http";
import { steamReady } from "@/lib/env";
import { steamFailure } from "@/lib/steam/failure";
import { runWatch } from "@/lib/watch";

export const maxDuration = 60;

/** Para hospedagens sem processo contínuo: chame a cada minuto. */
export async function GET(request: Request) {
  if (!fromCron(request)) return fail(401, "Não autorizado.");
  if (!steamReady()) return fail(503, "Servidor sem configuração.");
  try {
    return Response.json({ result: await runWatch() });
  } catch (error) {
    return steamFailure(error);
  }
}
