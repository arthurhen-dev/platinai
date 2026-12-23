import { rarity } from "./format";
import type { Achievement, PlatinumGuide, PlatinumStage } from "./types";

/** Nome de cada fase, da mais comum para a mais rara, conforme quantas fases o jogo tem. */
const PHASES = [
  ["Do começo ao fim"],
  ["Primeiros passos", "As mais raras"],
  ["Primeiros passos", "Meio do caminho", "As mais raras"],
  ["Primeiros passos", "Pegando o ritmo", "Reta avançada", "As mais raras"],
  ["Primeiros passos", "Pegando o ritmo", "Meio do caminho", "Reta avançada", "As mais raras"],
  ["Primeiros passos", "Pegando o ritmo", "Meio do caminho", "Mais fundo no jogo", "Reta avançada", "As mais raras"],
];
/** Tamanho que dá para encarar de uma vez */
const STEP = 8;

const byEase = (a: Achievement, b: Achievement) => (b.percent ?? -1) - (a.percent ?? -1) || a.position - b.position;

/** "Entre 12,0% e 40,5% dos jogadores têm estas." Só o que a Steam publica. */
function share(list: Achievement[]): string {
  const known = list.flatMap((a) => (a.percent === null ? [] : [a.percent]));
  if (!known.length) return "A Steam ainda não diz quantos jogadores têm estas.";
  const [low, high] = [rarity(Math.min(...known)), rarity(Math.max(...known))];
  return low === high ? `${high} dos jogadores têm estas.` : `Entre ${low} e ${high} dos jogadores têm estas.`;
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
    return [{ title, body, achievements: list.map((a) => a.apiName), warnings: lose.length ? [`Dá para perder: ${lose.join(", ")}. Faça antes de avançar na história.`] : [] }];
  };
  const steps = phases.map((p, i) => stage(p.title, count > 1 && i === 0 ? `São as mais comuns, então comece por aqui. ${share(p.list)}` : share(p.list), p.list));
  const last = steps.length > 1 ? steps.splice(-1) : [];
  return {
    status: "auto",
    summary: "Montado com os dados da Steam: começa pelo que mais gente já fez e termina no mais raro.",
    playthroughs: null,
    estHours: null,
    stages: [
      ...steps.flat(),
      ...stage("Colecionáveis", "Vá juntando enquanto joga, para não ter que voltar depois.", collectible),
      ...stage("Online e com amigos", "Precisam de internet ou de outras pessoas. Combine com alguém.", online),
      ...stage("Desafios", "Pedem habilidade ou uma regra especial. Deixe para quando dominar o jogo.", challenge),
      ...last.flat(),
      ...stage("Para fechar", "Saem quando o resto estiver pronto.", final),
    ],
    sources: [],
    updatedAt: "",
  };
}
