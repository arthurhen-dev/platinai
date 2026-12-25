import { z } from "zod";
import { AiError, canResearch } from "@/lib/guides/provider";
import { generateGuide, generatePlatinumGuide } from "@/lib/guides/generate";
import { openCatalogGame } from "@/lib/catalog-game";
import { fail, sameOrigin } from "@/lib/http";
import { allow } from "@/lib/limits";
import { takeAiQuota } from "@/lib/quota";
import { getRepo } from "@/lib/session";

export const maxDuration = 300;

const input = z.object({ appId: z.number().int().positive(), apiName: z.string().min(1).max(200).nullable() });

/** Pesquisa e salva um guia. apiName nulo gera o guia de 100% do jogo. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  if (repo.mode === "demo" || !canResearch()) return fail(409, "Geração de roteiros não configurada neste servidor.");
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "Pedido inválido.");
  const { appId, apiName } = parsed.data;

  // Fora da biblioteca, vale o que já foi aberto em Explorar.
  const opened = (await repo.game(appId)) ? null : await openCatalogGame(appId, async () => false);
  const game = opened && opened !== "limit" ? opened.game : await repo.game(appId);
  if (!game) return fail(404, "Abra o jogo em Explorar antes de gerar o roteiro.");
  const achievements = opened && opened !== "limit" ? opened.achievements : await repo.achievements(appId);
  const target = apiName ? achievements.find((a) => a.apiName === apiName) : null;
  if (apiName ? !target : achievements.length === 0) return fail(404, "Conquista não encontrada.");

  // Guias são compartilhados: não refaz os revisados nem os recentes.
  const current = apiName ? await repo.guide(appId, apiName) : await repo.platinumGuide(appId);
  if (current && (current.status === "verified" || Date.now() - Date.parse(current.updatedAt) < 7 * 86_400_000)) {
    return Response.json({ status: "saved" });
  }
  // Dois pedidos ao mesmo tempo pagariam duas vezes pelo mesmo guia.
  if (!(await allow("gerando", `${appId}/${apiName ?? ""}`, 1, 300))) return fail(409, "Este roteiro já está em geração. Aguarde alguns minutos.");
  if (!(await takeAiQuota(repo))) return fail(429, "Limite diário atingido. Tente novamente amanhã.");

  try {
    const status = target ? await generateGuide(game, target) : await generatePlatinumGuide(game, achievements);
    return Response.json({ status });
  } catch (error) {
    if (error instanceof AiError) return fail(502, error.message);
    console.error("Falha ao gerar guia", error);
    return fail(500, "Não foi possível salvar o roteiro.");
  }
}
