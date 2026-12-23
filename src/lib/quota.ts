import "server-only";
import { env } from "./env";
import { allow } from "./limits";
import type { Repo } from "./repo";

const DAY = 86_400;

/** O limite acompanha a conta Steam: excluir a conta e voltar não zera a contagem. */
export async function takeAiQuota(repo: Repo): Promise<boolean> {
  // A demonstração nunca gasta créditos de IA.
  if (repo.mode === "demo") return false;
  const { steamId, id } = await repo.profile();
  const e = env();
  return (await allow("ia", steamId ?? id, e.aiDailyLimit, DAY)) && (await allow("ia-geral", "todos", e.aiGlobalLimit, DAY));
}
