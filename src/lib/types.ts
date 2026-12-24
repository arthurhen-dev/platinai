export const CATEGORIES = ["story", "side", "collectible", "challenge", "misc", "online", "final"] as const;
export type Category = (typeof CATEGORIES)[number];

/** De onde veio uma classificação. Sempre aparece na interface. */
export type Origin = "verified" | "user" | "estimate";

export type AchStatus = "pending" | "ok" | "none" | "private" | "error";
export type GameState = "completed" | "in_progress" | "not_started" | "unavailable" | "unread";

export type LibrarySort = "recent" | "playtime" | "percent_desc" | "percent_asc" | "name";
export type LibraryView = "grid" | "list";

export interface Profile {
  id: string;
  steamId: string | null;
  email: string | null;
  name: string;
  avatarUrl: string | null;
  libraryPublic: boolean | null;
  librarySyncedAt: string | null;
  achievementsSyncedAt: string | null;
  createdAt: string;
}

export interface Preferences {
  libraryView: LibraryView;
  librarySort: LibrarySort;
  celebrations: boolean;
  autoSync: boolean;
}

export interface Game {
  appId: number;
  name: string;
  coverUrl: string | null;
  headerUrl: string | null;
  heroUrl: string | null;
  /** Imagem 16:9 da loja, para o fundo em tela cheia. null = ainda não buscamos; "" = a Steam não tem. */
  wideUrl: string | null;
  /** Tags da loja da Steam, das mais votadas para as menos */
  tags: string[];
  playtimeMinutes: number;
  playtime2Weeks: number;
  lastPlayedAt: string | null;
  achStatus: AchStatus;
  unlocked: number;
  total: number;
  completedAt: string | null;
  celebratedAt: string | null;
  /** Progresso vindo dos arquivos da Steam neste PC, ainda não conferido. */
  provisional?: boolean;
  favorite: boolean;
  pinned: boolean;
  /** Conquista escolhida para acompanhar no overlay e no celular */
  activeApiName: string | null;
}

export interface Facts {
  missable: boolean | null;
  online: boolean | null;
  category: Category | null;
  difficulty: number | null;
  estMinutes: number | null;
  note: string | null;
  sourceUrl: string;
}

export interface Achievement {
  appId: number;
  apiName: string;
  name: string;
  description: string | null;
  hidden: boolean;
  iconUrl: string | null;
  iconGrayUrl: string | null;
  percent: number | null;
  position: number;
  unlocked: boolean;
  unlockedAt: string | null;
  isGoal: boolean;
  category: Category;
  categoryOrigin: Origin;
  /** null = ninguém confirmou ainda. Nunca é estimado pelo texto. */
  missable: boolean | null;
  missableOrigin: Origin | null;
  online: boolean;
  onlineOrigin: Origin;
  facts: Facts | null;
  /** Como fazer, quando já há roteiro pesquisado */
  how: string | null;
  /** Até quando dá para fazer, ou como se perde, quando a conquista é perdível */
  missableWhen: string | null;
  /** Como está na Steam, quando o nome ou a descrição foram traduzidos */
  original?: { name: string; description: string | null };
  /** Está em inglês e o tradutor do programa ainda não passou por aqui */
  untranslated?: boolean;
}

export interface GuideSource {
  url: string;
  title: string;
}

export interface Guide {
  status: "verified" | "ai_draft" | "demo";
  objective: string;
  strategy: string | null;
  steps: string[];
  tips: string[];
  pitfalls: string[];
  warnings: string[];
  difficulty: number | null;
  estMinutes: number | null;
  missable: boolean | null;
  online: boolean | null;
  sources: GuideSource[];
  updatedAt: string;
}

export interface PlatinumStage {
  title: string;
  body: string;
  /** api_name das conquistas obtidas nesta etapa */
  achievements: string[];
  warnings: string[];
}

export interface PlatinumGuide {
  /** auto: sem pesquisa, montado na hora com os dados da Steam */
  status: "verified" | "ai_draft" | "demo" | "auto";
  summary: string;
  playthroughs: number | null;
  estHours: number | null;
  stages: PlatinumStage[];
  sources: GuideSource[];
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  body: string;
  done: boolean;
  position: number;
}

export interface JourneyEntry {
  appId: number;
  priority: 1 | 2 | 3;
  position: number;
  targetDate: string | null;
  addedAt: string;
  archivedAt: string | null;
  /** Minimizado na lista */
  compact: boolean;
}

export interface GoalMark {
  appId: number;
  apiName: string;
  name: string;
  iconUrl: string | null;
  percent: number | null;
  gameName: string;
}

export interface UnlockEvent {
  appId: number;
  apiName: string;
  name: string;
  iconUrl: string | null;
  percent: number | null;
  gameName: string;
  unlockedAt: string | null;
}

export interface CompletionGoal {
  id: string;
  kind: "achievements" | "games";
  target: number;
  baseline: number;
  deadline: string | null;
  createdAt: string;
}

export interface UnlockStats {
  /** YYYY-MM em ordem crescente */
  byMonth: { month: string; total: number }[];
  /** 0: <5%, 1: 5–10%, 2: 10–25%, 3: 25–50%, 4: 50%+ */
  byRarity: { bucket: number; total: number }[];
}

