import { canResearch } from "@/lib/guides/provider";
import { CATALOG } from "@/lib/catalog";
import { openCatalogGame } from "@/lib/catalog-game";
import { steamReady } from "@/lib/env";
import { generatePlatinumGuide } from "@/lib/guides/generate";
import { fail, fromCron } from "@/lib/http";
import { allow } from "@/lib/limits";
import { adminClient } from "@/lib/supabase/server";

export const maxDuration = 300;

/** Gera o guia de 100% do próximo jogo em destaque que ainda não tem um. Um por chamada, porque cada guia tem custo. */
export async function GET(request: Request) {
  if (!fromCron(request)) return fail(401, "Não autorizado.");
  if (!steamReady() || !canResearch()) return fail(503, "Configure a Steam, o Supabase e a IA com pesquisa primeiro.");
  const { data, error } = await adminClient().from("platinum_guides").select("app_id").limit(1000);
  if (error) return fail(500, "Não foi possível ler os guias.");
  const ready = new Set(data.map((r) => r.app_id));
  for (const [appId, name] of CATALOG.flatMap((s) => s.games)) {
    // Quem falhou ou não tem fonte confiável só volta para a fila depois de 30 dias.
    if (ready.has(appId) || !(await allow("guia-destaque", String(appId), 1, 30 * 86_400))) continue;
    const opened = await openCatalogGame(appId, async () => true);
    if (!opened || opened === "limit" || opened.achievements.length === 0) continue;
    return Response.json({ appId, name, status: await generatePlatinumGuide(opened.game, opened.achievements), ready: ready.size });
  }
  return Response.json({ status: "done", ready: ready.size });
}
