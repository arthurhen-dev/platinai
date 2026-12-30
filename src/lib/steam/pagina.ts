/**
 * Conquistas feitas, na página pública da comunidade. A Steam responde de dois jeitos:
 * em XML, na maioria dos jogos, e na página nova (/achievements/<número>), com os dados em JSON.
 * Em dezembro de 2026, os jogos com endereço próprio (Portal, Team Fortress 2, Warframe) só respondem na nova.
 */
export type PublicPage =
  | { status: "ok"; unlocks: { apiName: string; at: number }[]; /** A Steam não guarda registro da pessoa neste jogo. */ blank: boolean }
  | { status: "private" }
  | { status: "unknown" };

type Dict = Record<string, unknown>;
const dict = (v: unknown): Dict => (v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : {});
const list = (v: unknown): Dict[] => (Array.isArray(v) ? v.map(dict) : []);
const field = (text: string, name: string) => new RegExp(`<${name}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))\\s*</${name}>`).exec(text)?.slice(1).find((v) => v !== undefined)?.trim() ?? "";

export function readPublicPage(text: string): PublicPage {
  const data = /<script[^>]*\bid="valve-ssr-data"[^>]*>([\s\S]*?)<\/script>/.exec(text)?.[1];
  if (data) return readNew(data);
  const state = field(text, "privacyState");
  if (/private|privad/i.test(field(text, "error")) || (state && state !== "public")) return { status: "private" };
  if (!text.includes("<achievements>")) return { status: "unknown" };
  const unlocks = [...text.matchAll(/<achievement closed="1">([\s\S]*?)<\/achievement>/g)].map(([, block]) => ({ apiName: field(block, "apiname"), at: Number(field(block, "unlockTimestamp")) || 0 }));
  return { status: "ok", unlocks, blank: false };
}

function readNew(data: string): PublicPage {
  try {
    const queries = list(dict(JSON.parse(String(dict(dict(JSON.parse(data)).renderContext).queryData))).queries);
    const find = (at: number, name: string) => {
      const q = queries.find((q) => Array.isArray(q.queryKey) && q.queryKey[at] === name);
      return q ? dict(dict(q.state).data) : null;
    };
    const mine = find(2, "user_achievements");
    const names = new Map(list(find(2, "schema_v2")?.groups).flatMap((g) => list(g.achievements)).map((a) => [Number(a.internal_key), String(a.api_name ?? "")]));
    if (!mine?.achievements || names.size === 0) return { status: "unknown" };
    const blank = !mine.schema_hash;
    // 3 é o perfil público. Sem registro e sem perfil público, o que falta é permissão.
    const visible = dict(find(0, "PlayerLinkDetails")?.public_data).visibility_state;
    if (blank && visible !== undefined && visible !== 3) return { status: "private" };
    const unlocks = list(Object.values(dict(mine.achievements)))
      .filter((a) => a.unlocked === true)
      .map((a) => ({ apiName: names.get(Number(a.internal_key)) ?? "", at: Number(a.unlock_time) || 0 }));
    return { status: "ok", unlocks, blank };
  } catch {
    return { status: "unknown" };
  }
}
