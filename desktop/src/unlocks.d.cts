export interface LocalAchievement {
  apiName: string;
  name: string;
  description: string;
  hidden: boolean;
  icon: string | null;
  iconGray: string | null;
}
export function readSchema(buffer: Buffer): Map<string, LocalAchievement>;
export function readUnlocked(buffer: Buffer): Map<string, number>;
