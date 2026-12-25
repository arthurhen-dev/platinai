import { nextSteps } from "./roadmap";
import type { Achievement, Game, PlatinumGuide } from "./types";

/** O cartão do jogo do momento: progresso e as três próximas. */
export interface Playing {
  appId: number;
  name: string;
  coverUrl: string | null;
  headerUrl: string | null;
  unlocked: number;
  total: number;
  next: { apiName: string; name: string; iconUrl: string | null; iconGrayUrl: string | null; missable: boolean }[];
}

export const toPlaying = (g: Game, achievements: Achievement[], guide: PlatinumGuide | null): Playing => ({
  appId: g.appId,
  name: g.name,
  coverUrl: g.coverUrl,
  headerUrl: g.headerUrl,
  unlocked: g.unlocked,
  total: g.total,
  next: nextSteps(achievements, 3, g.activeApiName, guide).map((a) => ({ apiName: a.apiName, name: a.name, iconUrl: a.iconUrl, iconGrayUrl: a.iconGrayUrl, missable: a.missable === true })),
});
