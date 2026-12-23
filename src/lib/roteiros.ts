import { PERDIVEIS } from "@/content/perdiveis";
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
  achievements: Record<string, { how: string; steps?: string[]; missable: boolean | null; online: boolean | null }>;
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
    warnings: a.missable ? (stage?.warnings ?? []) : [],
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
  const list = PERDIVEIS.get(appId);
  const known = list ? (list.ids.includes(apiName) ? true : list.all || list.safe?.includes(apiName) ? false : null) : null;
  const missable = a?.missable ?? known;
  const online = a?.online ?? null;
  if (missable === null && online === null) return null;
  return { missable, online, category: null, difficulty: null, estMinutes: null, note: null, sourceUrl: a?.missable != null || !list ? r!.sources[0].url : list.source };
}

export const roteiroMissable = (appId: number) => [
  ...new Map(
    [
      ...Object.entries(find(appId)?.achievements ?? {}).flatMap(([api_name, a]) => (a.missable ? [api_name] : [])),
      ...(PERDIVEIS.get(appId)?.ids ?? []),
    ].map((api_name) => [api_name, { app_id: appId, api_name }]),
  ).values(),
];

export const withHow = (list: Achievement[]): Achievement[] => list.map((a) => ({ ...a, how: find(a.appId)?.achievements[a.apiName]?.how ?? null }));
