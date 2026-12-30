import { nextSteps } from "./roadmap";
import type { Repo } from "./repo";
import type { ChecklistItem } from "./types";

export interface Focus {
  game: { appId: number; name: string; unlocked: number; total: number };
  achievement: { apiName: string; name: string; description: string | null; iconUrl: string | null; iconGrayUrl: string | null; missable: boolean } | null;
  /** true quando a pessoa escolheu; false quando é só a sugestão */
  chosen: boolean;
  step: { body: string; index: number; total: number } | null;
  /** Havia passos e todos foram marcados */
  finished: boolean;
}

/** Só os passos do roteiro. Os que a pessoa escrevia até a 1.7.8 continuam no banco, mas não aparecem mais. */
const progress = (items: ChecklistItem[], guideSteps: string[]) =>
  guideSteps.map((step) => {
    const body = step.slice(0, 500);
    const item = items.find((i) => i.body === body);
    return { body, id: item?.id ?? null, done: item?.done ?? false };
  });

async function read(repo: Repo, appId: number) {
  const game = await repo.game(appId);
  if (!game) return null;
  const [all, plan] = await Promise.all([repo.achievements(appId), repo.platinumGuide(appId)]);
  const pending = all.filter((a) => !a.unlocked);
  const chosen = pending.find((a) => a.apiName === game.activeApiName);
  const achievement = chosen ?? nextSteps(pending, 1, null, plan)[0] ?? null;
  const [items, guide] = achievement
    ? await Promise.all([repo.checklist(appId, achievement.apiName), repo.guide(appId, achievement.apiName)])
    : [[], null];
  return { game, achievement, chosen: Boolean(chosen), items, guideSteps: guide?.steps ?? [] };
}

/** O que o cartão fixado mostra: uma conquista e um único passo. */
export async function getFocus(repo: Repo, appId: number): Promise<Focus | null> {
  const r = await read(repo, appId);
  if (!r) return null;
  const { game, achievement: a, items, guideSteps } = r;
  const steps = progress(items, guideSteps);
  const index = steps.findIndex((s) => !s.done);
  return {
    game: { appId, name: game.name, unlocked: game.unlocked, total: game.total },
    achievement: a && {
      apiName: a.apiName,
      name: a.name,
      description: a.description,
      iconUrl: a.iconUrl,
      iconGrayUrl: a.iconGrayUrl,
      missable: a.missable === true,
    },
    chosen: r.chosen,
    step: index >= 0 ? { body: steps[index].body, index, total: steps.length } : null,
    finished: steps.length > 0 && index < 0,
  };
}

/** Conclui o passo atual. Os passos do roteiro só entram no banco na primeira vez que um deles é concluído. */
export async function completeStep(repo: Repo, appId: number): Promise<string | null> {
  const r = await read(repo, appId);
  if (!r?.achievement) return null;
  const { apiName } = r.achievement;
  const next = progress(r.items, r.guideSteps).find((s) => !s.done);
  if (!next) return null;
  let { id } = next;
  if (!id) {
    await repo.addChecklistItems(appId, apiName, [next.body]);
    id = (await repo.checklist(appId, apiName)).find((i) => i.body === next.body)?.id ?? null;
  }
  if (!id) return null;
  await repo.updateChecklistItem(id, { done: true });
  return next.body;
}
