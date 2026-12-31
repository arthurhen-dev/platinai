import { localMode } from "@/lib/env";
import { getFocus } from "@/lib/focus";
import { fail } from "@/lib/http";
import { gameState } from "@/lib/progress";
import { getRepo } from "@/lib/session";

/** O que o programa mostra no perfil do Discord. Só lê o que já está salvo: nada é pedido à Steam. */
export async function GET(request: Request) {
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  if (!localMode() && repo.mode !== "demo") return fail(404, "Disponível somente no programa.");
  const id = new URL(request.url).searchParams.get("jogo");
  if (id === null) {
    const games = await repo.games();
    return Response.json({ platinums: games.filter((g) => gameState(g) === "completed").length });
  }
  if (!/^[1-9]\d{0,9}$/.test(id)) return fail(400, "Jogo inválido.");
  const [game, focus] = await Promise.all([repo.game(Number(id)), getFocus(repo, Number(id))]);
  return Response.json({
    game: game && { name: game.name, unlocked: game.unlocked, total: game.total, image: game.coverUrl || game.headerUrl },
    chosen: focus?.chosen ?? false,
    next: focus?.achievement ? { name: focus.achievement.name, image: focus.achievement.iconUrl } : null,
  });
}
