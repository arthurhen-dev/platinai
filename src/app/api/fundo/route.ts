import { parseScreen } from "@/lib/cena";
import { localMode } from "@/lib/env";
import { background, kindOf, saveMore } from "@/lib/fundos";
import { fail, sameOrigin } from "@/lib/http";
import { openNow } from "@/lib/local/open-now";
import { sortGames } from "@/lib/progress";
import { getRepo } from "@/lib/session";

/** Quantas baixar por vez: rápido o bastante para a biblioteca inteira em poucos minutos, sem tomar a internet da pessoa. */
const BATCH = 3;

/** A imagem de fundo nítida de um jogo da biblioteca, guardada neste PC. Só existe no programa. */
export async function GET(request: Request) {
  const local = localMode();
  const repo = local && (await getRepo());
  if (!local || !repo) return fail(404, "Imagem não encontrada.");
  const query = new URL(request.url).searchParams;
  const id = query.get("jogo") ?? "";
  const screen = parseScreen(query.get("tela"));
  if (!/^[1-9]\d{0,9}$/.test(id) || !screen) return fail(400, "Solicitação inválida.");
  const game = await repo.game(Number(id));
  const image = game && (await background(local.dir, game, screen));
  if (!image || typeof image === "string") return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  // O endereço muda junto com a arte: o que já foi aberto nunca precisa ser pedido de novo.
  return new Response(new Uint8Array(image), { headers: { "Content-Type": kindOf(image)!, "Cache-Control": "private, max-age=31536000, immutable" } });
}

/** Guarda mais algumas. A janela chama de novo enquanto faltar, e só quando está à vista. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const local = localMode();
  const repo = local && (await getRepo());
  if (!local || !repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  const screen = parseScreen(new URL(request.url).searchParams.get("tela"));
  if (!screen) return fail(400, "Solicitação inválida.");
  // Com um jogo aberto, a internet é dele.
  if (await openNow((await repo.profile()).id)) return Response.json({ left: 1, wait: true });
  const [games, journey] = await Promise.all([repo.games(), repo.journey()]);
  const listed = new Set(journey.filter((j) => !j.archivedAt).map((j) => j.appId));
  // Primeiro os que aparecem no Início. Jogo cuja arte ainda não foi procurada espera: ela mudaria logo depois.
  const order = sortGames(games.filter((g) => g.wideUrl !== null), "recent").sort((a, b) => Number(listed.has(b.appId)) - Number(listed.has(a.appId)));
  return Response.json(await saveMore(local.dir, order, screen, BATCH));
}
