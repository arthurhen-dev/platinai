import { ROTEIROS } from "@/content/roteiros";
import type { Achievement, Facts, Guide, GuideSource, PlatinumGuide, PlatinumStage } from "./types";

/** Roteiro pesquisado, que vai junto com o app. Um arquivo por jogo em src/content/roteiros. */
export interface Roteiro {
  appId: number;
  name: string;
  updatedAt: string;
  summary: string;
  playthroughs: number | null;
  estHours: number | null;
  stages: PlatinumStage[];
  achievements: Record<string, { how: string; steps?: string[]; missable: boolean | null; /** Até quando dá para fazer, nas que se perdem */ when?: string; online: boolean | null }>;
  sources: GuideSource[];
}

const find = (appId: number) => ROTEIROS.get(appId) ?? null;
const stamp = (r: Roteiro) => `${r.updatedAt}T12:00:00Z`;

export function roteiroGuide(appId: number): PlatinumGuide | null {
  const r = find(appId);
  return r && { status: "ai_draft", summary: r.summary, playthroughs: r.playthroughs, estHours: r.estHours, stages: r.stages, sources: r.sources, updatedAt: stamp(r) };
}

export function roteiroStep(appId: number, apiName: string): Guide | null {
  const r = find(appId);
  const a = r?.achievements[apiName];
  if (!r || !a) return null;
  const stage = r.stages.find((s) => s.achievements.includes(apiName));
  return {
    status: "ai_draft",
    objective: a.how,
    strategy: null,
    steps: a.steps ?? [],
    tips: [],
    pitfalls: [],
    warnings: a.missable ? (a.when ? [a.when] : (stage?.warnings ?? [])) : [],
    difficulty: null,
    estMinutes: null,
    missable: a.missable,
    online: a.online,
    sources: r.sources,
    updatedAt: stamp(r),
  };
}

export function roteiroFacts(appId: number, apiName: string): Facts | null {
  const r = find(appId);
  const a = r?.achievements[apiName];
  if (!r || !a || (a.missable === null && a.online === null)) return null;
  return { missable: a.missable, online: a.online, category: null, difficulty: null, estMinutes: null, note: null, sourceUrl: r.sources[0].url };
}

export const roteiroMissable = (appId: number) =>
  Object.entries(find(appId)?.achievements ?? {}).flatMap(([api_name, a]) => (a.missable ? [{ app_id: appId, api_name }] : []));

export const withHow = (list: Achievement[]): Achievement[] =>
  list.map((a) => {
    const found = find(a.appId)?.achievements[a.apiName];
    return { ...a, how: found?.how ?? null, missableWhen: found?.when ?? null };
  });
