import type { PlaySession } from "../activity";
import type {
  Achievement,
  Category,
  ChecklistItem,
  CompletionGoal,
  Game,
  GoalMark,
  Guide,
  JourneyEntry,
  PlatinumGuide,
  Preferences,
  Profile,
  UnlockEvent,
  UnlockStats,
} from "../types";

/**
 * Tudo que as páginas precisam ler e gravar sobre o usuário atual.
 * Há duas implementações: Supabase (conta Steam real) e demonstração (memória).
 */
export interface Repo {
  readonly mode: "steam" | "demo";
  profile(): Promise<Profile>;
  preferences(): Promise<Preferences>;
  savePreferences(patch: Partial<Preferences>): Promise<void>;

  games(): Promise<Game[]>;
  game(appId: number): Promise<Game | null>;
  updateGame(appId: number, patch: { favorite?: boolean; pinned?: boolean; celebrated?: boolean; active?: string | null }): Promise<void>;
  achievements(appId: number): Promise<Achievement[]>;
  setMark(
    appId: number,
    apiName: string,
    patch: { isGoal?: boolean; category?: Category | null; missable?: boolean | null },
  ): Promise<void>;
  goalMarks(): Promise<GoalMark[]>;
  /** Pendentes confirmadas como perdíveis (por fonte ou pelo usuário) nos jogos informados. */
  missableAlerts(appIds: number[]): Promise<GoalMark[]>;

  recentUnlocks(limit: number, offset?: number): Promise<UnlockEvent[]>;
  unlockStats(): Promise<UnlockStats>;
  playSessions(since: string): Promise<PlaySession[]>;
  unlockTimes(since: string): Promise<string[]>;

  guide(appId: number, apiName: string): Promise<Guide | null>;
  platinumGuide(appId: number): Promise<PlatinumGuide | null>;

  checklist(appId: number, apiName: string): Promise<ChecklistItem[]>;
  addChecklistItems(appId: number, apiName: string, bodies: string[]): Promise<void>;
  updateChecklistItem(id: string, patch: { done?: boolean; body?: string }): Promise<void>;
  removeChecklistItem(id: string): Promise<void>;

  /** Capas já guardadas de jogos de fora da biblioteca. */
  covers(appIds: number[]): Promise<Map<number, string>>;

  journey(): Promise<JourneyEntry[]>;
  addToJourney(appId: number): Promise<void>;
  updateJourney(
    appId: number,
    patch: { priority?: 1 | 2 | 3; targetDate?: string | null; archived?: boolean; compact?: boolean },
  ): Promise<void>;
  reorderJourney(appIds: number[]): Promise<void>;
  removeFromJourney(appId: number): Promise<void>;

  completionGoals(): Promise<CompletionGoal[]>;
  addCompletionGoal(goal: Pick<CompletionGoal, "kind" | "target" | "baseline" | "deadline">): Promise<void>;
  removeCompletionGoal(id: string): Promise<void>;

}
