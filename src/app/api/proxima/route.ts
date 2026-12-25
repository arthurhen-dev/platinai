import { nextSteps } from "@/lib/roadmap";
import { getRepo } from "@/lib/session";

/** A próxima conquista de um jogo, para o Início. Um por vez: buscar a fila inteira atrasaria a tela. */
export async function GET(request: Request) {
  const repo = await getRepo();
  if (!repo) return Response.json(null, { status: 401 });
  const id = new URL(request.url).searchParams.get("jogo") ?? "";
  const game = /^\d{1,10}$/.test(id) ? await repo.game(Number(id)) : null;
  if (!game) return Response.json(null, { status: 404 });
  const [achievements, guide] = await Promise.all([repo.achievements(game.appId), repo.platinumGuide(game.appId)]);
  const next = nextSteps(achievements, 1, game.activeApiName, guide)[0];
  return Response.json(next ? { apiName: next.apiName, name: next.name, iconUrl: next.iconUrl, iconGrayUrl: next.iconGrayUrl } : null);
}
