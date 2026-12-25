import type { Achievement, Category, Facts, Origin } from "./types";

export const CATEGORY_LABEL: Record<Category, string> = {
  story: "Progressão da história",
  side: "Missões secundárias",
  collectible: "Colecionáveis",
  challenge: "Desafios",
  misc: "Outras",
  online: "Online ou cooperativas",
  final: "Requisitos finais",
};
export const CATEGORY_SHORT: Record<Category, string> = {
  story: "História",
  side: "Secundária",
  collectible: "Colecionável",
  challenge: "Desafio",
  misc: "Outra",
  online: "Online ou cooperativa",
  final: "Final",
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// A ordem importa: a primeira regra que bater decide. Só o texto oficial da conquista é usado.
const RULES: [Category, RegExp][] = [
  [
    "final",
    /\b(all|every|todas as|todos os) (other )?(outras |outros )?(achievements?|trophies|conquistas|trofeus)\b|\b100 ?% (completion|complete|de conclusao)\b|\bplatinum trophy\b/,
  ],
  [
    "online",
    /\b(multiplayer|multijogador|online|co-?op(erativ[oa])?|cooperative|pvp|ranked|ranqueada|matchmaking|deathmatch|leaderboards?|with (a|another|other|\d+) (friends?|players?)|com (um|uma|outro|outros|outra|\d+) (amigos?|amigas?|jogador(es)?))\b/,
  ],
  [
    "collectible",
    /\b(collect|gather all|coletes?|colete|coletar|colecion\w*|collectibles?|reuna|junte tod[oa]s|(find|discover|encontre|descubra|ache) (all|every|tod[oa]s|cada)|pages? collected|all (relics|notes|journals|documents|secrets)|tod[oa]s (as|os) (reliquias|notas|diarios|documentos|segredos|cartas|paginas|mapas))\b/,
  ],
  [
    "challenge",
    /\b(without (dying|taking|being|using|getting)|no damage|sem (morrer|sofrer|levar|receber|usar|ser)|in (under|less than)|em menos de|abaixo de|hardest|hard mode|nightmare|(modo|dificuldade) (dificil|pesadelo|maxim\w+)|hard difficulty|highest difficulty|speedrun|flawless|perfeit[oa]|perfect|consecutiv\w+|in a row|seguid[oa]s|permadeath|morte permanente)\b/,
  ],
  [
    "side",
    /\b(side ?(quests?|missions?|stories)|optional|secundari[oa]s?|opciona(l|is)|bount(y|ies)|contratos?|contracts?|errands?)\b/,
  ],
  [
    "story",
    /\b((complete|finish|beat|conclua|termine|finalize|complete|venca) (the |o |a )?(prologue|prologo|tutorial|chapter|capitulo|act|ato|main story|historia|campaign|campanha|game|jogo|episode|episodio)|(chapter|capitulo|act|ato|episode|episodio) ([ivx]+|\d+)|story mode|modo historia|ending|final verdadeiro|epilog(o|ue))\b/,
  ],
];

/** Estimativa pelo nome e descrição oficiais. */
export function guessCategory(name: string, description: string | null): Category {
  const text = normalize(`${name}. ${description ?? ""}`);
  return RULES.find(([, re]) => re.test(text))?.[0] ?? "misc";
}

export interface RawAchievement {
  appId: number;
  apiName: string;
  name: string;
  description: string | null;
  hidden: boolean;
  iconUrl: string | null;
  iconGrayUrl: string | null;
  percent: number | null;
  position: number;
}
export interface Mark {
  isGoal: boolean;
  category: Category | null;
  missable: boolean | null;
}

/** Junta fonte verificada, marcação do usuário e estimativa, guardando a origem de cada dado. */
export function enrich(
  raw: RawAchievement,
  unlock: { unlockedAt: string | null } | undefined,
  mark: Mark | undefined,
  facts: Facts | null,
): Achievement {
  const guess = guessCategory(raw.name, raw.description);
  const [category, categoryOrigin]: [Category, Origin] = mark?.category
    ? [mark.category, "user"]
    : facts?.category
      ? [facts.category, "verified"]
      : [guess, "estimate"];
  const [missable, missableOrigin]: [boolean | null, Origin | null] =
    mark?.missable != null
      ? [mark.missable, "user"]
      : facts?.missable != null
        ? [facts.missable, "verified"]
        : [null, null];
  const online = facts?.online ?? category === "online";
  return {
    ...raw,
    unlocked: Boolean(unlock),
    unlockedAt: unlock?.unlockedAt ?? null,
    isGoal: mark?.isGoal ?? false,
    category,
    categoryOrigin,
    missable,
    missableOrigin,
    online,
    onlineOrigin: facts?.online != null ? "verified" : categoryOrigin,
    facts,
    how: null,
    missableWhen: null,
  };
}
