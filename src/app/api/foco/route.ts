import { completeStep, getFocus } from "@/lib/focus";
import { fail, sameOrigin } from "@/lib/http";
import { getRepo } from "@/lib/session";

const game = (request: Request) => {
  const id = new URL(request.url).searchParams.get("jogo") ?? "";
  return /^[1-9]\d{0,9}$/.test(id) ? Number(id) : null;
};

/** Conquista em foco e o próximo passo, para o cartão fixado do overlay. */
export async function GET(request: Request) {
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  const appId = game(request);
  if (!appId) return fail(400, "Jogo inválido.");
  return Response.json({ focus: await getFocus(repo, appId) });
}

/** Marca o passo atual como feito. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  const appId = game(request);
  if (!appId) return fail(400, "Jogo inválido.");
  const done = await completeStep(repo, appId);
  return Response.json({ done, focus: await getFocus(repo, appId) });
}
