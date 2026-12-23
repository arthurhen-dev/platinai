export function readSchema(buffer: Buffer): Map<string, { apiName: string; name: string; description: string; icon: string | null }>;
export function readUnlocked(buffer: Buffer): Map<string, number>;
