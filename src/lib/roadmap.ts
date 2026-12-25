import { CATEGORIES, type Achievement, type Category, type PlatinumGuide } from "./types";

const byEase = (a: Achievement, b: Achievement) =>
  // Perdíveis primeiro; depois as mais comuns entre jogadores.
  Number(b.missable === true) - Number(a.missable === true) ||
  (b.percent ?? -1) - (a.percent ?? -1) ||
  a.position - b.position;

export function buildRoadmap(achievements: Achievement[], active: string | null = null, guide: PlatinumGuide | null = null) {
  const pending = achievements.filter((a) => !a.unlocked);
  const groups = CATEGORIES.map((category) => {
    const all = achievements.filter((a) => a.category === category);
    return {
      category: category as Category,
      total: all.length,
      done: all.filter((a) => a.unlocked).length,
      pending: all.filter((a) => !a.unlocked).sort(byEase),
    };
  }).filter((g) => g.total > 0);

  const missable = pending.filter((a) => a.missable === true).sort(byEase);
  // Pendentes sem confirmação: a interface pede para conferir antes de avançar na história.
  const unchecked = pending.filter((a) => a.missable === null);
  return { groups, missable, unchecked, next: nextSteps(pending, 5, active, guide), pending: pending.length };
}

/**
 * O que tentar agora: a escolhida para aparecer no jogo, depois a ordem do roteiro pesquisado.
 * Sem roteiro, as perdíveis e depois as mais comuns fora do grupo final.
 */
export function nextSteps(achievements: Achievement[], limit = 5, active: string | null = null, guide: PlatinumGuide | null = null): Achievement[] {
  const order = new Map((guide?.stages ?? []).flatMap((s) => s.achievements).map((id, i) => [id, i]));
  const place = (a: Achievement) => order.get(a.apiName) ?? order.size;
  return achievements
    .filter((a) => !a.unlocked)
    .sort(
      (a, b) =>
        Number(b.apiName === active) - Number(a.apiName === active) ||
        place(a) - place(b) ||
        Number(a.category === "final") - Number(b.category === "final") ||
        byEase(a, b),
    )
    .slice(0, limit);
}
