import { nextSteps } from "./roadmap";
import type { Repo } from "./repo";

export interface Focus {
  game: { appId: number; name: string; unlocked: number; total: number };
  achievement: { apiName: string; name: string; description: string | null; iconUrl: string | null; iconGrayUrl: string | null; missable: boolean } | null;
  /** true quando a pessoa escolheu; false quando é só a sugestão */
  chosen: boolean;
  step: { body: string; index: number; total: number } | null;
  /** Havia passos e todos foram marcados */
  finished: boolean;
}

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
  const steps = items.length ? items : guideSteps.map((body) => ({ body, done: false }));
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

/** Conclui o passo atual. Se a lista ainda não existe, ela nasce com os passos do guia. */
export async function completeStep(repo: Repo, appId: number): Promise<string | null> {
  const r = await read(repo, appId);
  if (!r?.achievement) return null;
  let { items } = r;
  if (items.length === 0 && r.guideSteps.length) {
    await repo.addChecklistItems(appId, r.achievement.apiName, r.guideSteps.map((s) => s.slice(0, 500)));
    items = await repo.checklist(appId, r.achievement.apiName);
  }
  const next = items.find((i) => !i.done);
  if (!next) return null;
  await repo.updateChecklistItem(next.id, { done: true });
  return next.body;
}
