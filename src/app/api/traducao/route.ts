import { describe } from "@/lib/describe";
import { fail, sameOrigin } from "@/lib/http";
import { getRepo } from "@/lib/session";
import { translateGame } from "@/lib/traducao";

const gameOf = (request: Request) => {
  const id = new URL(request.url).searchParams.get("jogo") ?? "";
  return /^[1-9]\d{0,9}$/.test(id) ? Number(id) : null;
};

/** Traduz mais um pouco das descrições em inglês deste jogo. A tela chama de novo enquanto sobrar. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  const appId = gameOf(request);
  if (!appId) return fail(400, "Jogo inválido.");
  return Response.json(await translateGame(appId, await repo.achievements(appId)));
}

/** Nome e descrição de uma conquista em português, para o aviso que aparece durante o jogo. */
export async function GET(request: Request) {
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  const appId = gameOf(request);
  const apiName = new URL(request.url).searchParams.get("conquista");
  if (!appId || !apiName) return fail(400, "Solicitação inválida.");
  const find = async () => (await repo.achievements(appId)).find((a) => a.apiName === apiName);
  let a = await find();
  if (a?.untranslated) {
    await translateGame(appId, [a]);
    a = await find();
  }
  if (!a) return fail(404, "Conquista não encontrada.");
  return Response.json({ name: a.name, description: a.description === null ? null : describe(a) });
}
