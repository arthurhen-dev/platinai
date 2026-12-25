import { localMode } from "@/lib/env";
import { fail } from "@/lib/http";
import { allow } from "@/lib/limits";
import { getRepo } from "@/lib/session";

/** Cópia dos dados da própria conta, em JSON. */
export async function GET() {
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  const profile = await repo.profile();
  if (repo.mode === "steam" && !localMode() && !(await allow("dados", profile.id, 5, 3600))) return fail(429, "Download recente. Tente novamente em uma hora.");
  const all = new Date(0).toISOString();
  const [preferences, games, journey, goals, objectives, sessions] = await Promise.all([
    repo.preferences(),
    repo.games(),
    repo.journey(),
    repo.completionGoals(),
    repo.goalMarks(),
    repo.playSessions(all),
  ]);
  const unlocks = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await repo.recentUnlocks(1000, offset);
    unlocks.push(...page);
    if (page.length < 1000) break;
  }
  return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), profile, preferences, games, unlocks, sessions, journey, goals, objectives }, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="platify-meus-dados.json"', "cache-control": "private, no-store" },
  });
}
