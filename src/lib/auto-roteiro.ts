import { rarity } from "./format";
import type { Achievement, PlatinumGuide, PlatinumStage } from "./types";

/** Nome de cada fase, da mais comum para a mais rara, conforme quantas fases o jogo tem. */
const PHASES = [
  ["Todas as conquistas"],
  ["Etapa inicial", "Mais raras"],
  ["Etapa inicial", "Etapa intermediária", "Mais raras"],
  ["Etapa inicial", "Etapa intermediária", "Etapa avançada", "Mais raras"],
  ["Etapa inicial", "Etapa básica", "Etapa intermediária", "Etapa avançada", "Mais raras"],
  ["Etapa inicial", "Etapa básica", "Etapa intermediária", "Etapa avançada", "Etapa final", "Mais raras"],
];
/** Tamanho que dá para encarar de uma vez */
const STEP = 8;

const byEase = (a: Achievement, b: Achievement) => (b.percent ?? -1) - (a.percent ?? -1) || a.position - b.position;

/** "Desbloqueadas por 12,0% a 40,5% dos jogadores." Só o que a Steam publica. */
function share(list: Achievement[]): string {
  const known = list.flatMap((a) => (a.percent === null ? [] : [a.percent]));
  if (!known.length) return "Raridade não informada pela Steam.";
  const [low, high] = [rarity(Math.min(...known)), rarity(Math.max(...known))];
  return low === high ? `${list.length === 1 ? "Desbloqueada" : "Desbloqueadas"} por ${high} dos jogadores.` : `Desbloqueadas por ${low} a ${high} dos jogadores.`;
}

/**
 * Roteiro de qualquer jogo, montado só com os dados da Steam: tipo de cada conquista e quantos jogadores a têm.
 * As fases não mudam conforme a pessoa avança, para ela não se perder no caminho.
 */
export function autoRoteiro(achievements: Achievement[]): PlatinumGuide {
  const rest = [...achievements].sort(byEase);
  const take = (test: (a: Achievement) => boolean, min: number) => {
    const found = rest.filter(test);
    if (found.length < min) return [];
    for (const a of found) rest.splice(rest.indexOf(a), 1);
    return found;
  };
  const final = take((a) => a.category === "final", 1);
  const online = take((a) => a.online || a.category === "online", 1);
  // Uma ou duas soltas não fazem uma etapa: ficam nas fases.
  const collectible = take((a) => a.category === "collectible", 3);
  const challenge = take((a) => a.category === "challenge", 3);

  const count = Math.min(PHASES.length, Math.max(1, Math.round(rest.length / STEP)));
  const phases = rest.length
    ? PHASES[count - 1].map((title, i) => ({ title, list: rest.slice(Math.round((i * rest.length) / count), Math.round(((i + 1) * rest.length) / count)) }))
    : [];

  const stage = (title: string, body: string, list: Achievement[]): PlatinumStage[] => {
    if (!list.length) return [];
    const lose = list.filter((a) => a.missable && !a.unlocked).map((a) => a.name);
    return [{ title, body, achievements: list.map((a) => a.apiName), warnings: lose.length ? [`${lose.length === 1 ? "Pode ser perdida" : "Podem ser perdidas"}: ${lose.join(", ")}. Conclua antes de avançar na história.`] : [] }];
  };
  const steps = phases.map((p, i) => stage(p.title, count > 1 && i === 0 ? `Conquistas mais comuns. ${share(p.list)}` : share(p.list), p.list));
  const last = steps.length > 1 ? steps.splice(-1) : [];
  return {
    status: "auto",
    summary: "Roteiro gerado com dados da Steam, da conquista mais comum à mais rara.",
    playthroughs: null,
    estHours: null,
    stages: [
      ...steps.flat(),
      ...stage("Colecionáveis", "Colete durante a campanha para evitar retornos.", collectible),
      ...stage("Online ou cooperativas", "Exigem conexão com a internet ou outros jogadores.", online),
      ...stage("Desafios", "Exigem habilidade ou condições específicas.", challenge),
      ...last.flat(),
      ...stage("Conclusão", "Desbloqueadas ao concluir as demais.", final),
    ],
    sources: [],
    updatedAt: "",
  };
}
