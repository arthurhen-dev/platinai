import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readSchema, readUnlocked } from "../../../desktop/src/unlocks.cjs";
import { env, localMode } from "../env";
import { call, dict, list, SteamError, storeItems, str, type OwnedGame, type SchemaItem } from "./api";

/**
 * A Steam sem chave de API, para o programa de PC: o perfil público da pessoa, o que a Steam publica sobre cada jogo
 * e os arquivos que o cliente da Steam já guarda neste computador. Nada aqui usa senha, sessão ou chave.
 */
const COMMUNITY = process.env.PLATIFY_TEST_COMMUNITY || "https://steamcommunity.com";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const accountOf = (steamId: string) => String(BigInt(steamId) - BigInt("76561197960265728"));

/** Uma leitura por vez, com um respiro: a comunidade da Steam bloqueia por alguns minutos quem pede rápido demais. */
let line: Promise<unknown> = Promise.resolve();
let last = 0;
function queue<T>(run: () => Promise<T>): Promise<T> {
  const next = line.then(async () => {
    await wait(Math.max(0, last + 250 - Date.now()));
    last = Date.now();
    return run();
  });
  line = next.catch(() => {});
  return next;
}

async function xml(url: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    try {
      const res = await queue(() => fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) }));
      status = res.status;
      if (res.ok) return await res.text();
    } catch {
      // Sem resposta: tenta de novo abaixo.
    }
    if (attempt >= 2) throw new SteamError(status === 429 ? "rate_limit" : "unavailable", `A Steam não respondeu (HTTP ${status || "sem resposta"}).`);
    await wait((status === 429 ? 5000 : 800) * 2 ** attempt);
  }
}
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (v: string) => v.replace(/&(?:#(\d+)|(amp|lt|gt|quot|apos));/g, (_, n, name) => (n ? String.fromCodePoint(Number(n)) : ENTITIES[name]));
const tag = (text: string, name: string) => {
  const m = new RegExp(`<${name}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))\\s*</${name}>`).exec(text);
  return m ? (m[1] ?? plain(m[2])).trim() || null : null;
};

export async function publicPlayer(steamId: string) {
  const text = await xml(`${COMMUNITY}/profiles/${steamId}/?xml=1`);
  const head = text.split("<mostPlayedGames>")[0];
  if (!head.includes("<steamID64>")) return null;
  const image = tag(head, "avatarFull");
  return { name: tag(head, "steamID") ?? "Jogador", avatarUrl: image?.startsWith("https://") ? image : null, isPublic: tag(head, "privacyState") === "public", playingAppId: null };
}

/** O que a Steam publica sobre as conquistas de um jogo: nomes e descrições em português, ícones e raridade. */
const published = new Map<number, { at: number; items: Promise<(SchemaItem & { percent: number | null })[]> }>();
export function publicAchievements(appId: number) {
  const hit = published.get(appId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.items;
  const icon = (file: unknown) => (typeof file === "string" && /^[\w-]+\.(jpg|png)$/i.test(file) ? `https://shared.fastly.steamstatic.com/community_assets/images/apps/${appId}/${file}` : null);
  const items = call("IPlayerService/GetGameAchievements/v1", { appid: appId, language: env().steamLanguage }).then(({ body }) =>
    list(dict(dict(body).response).achievements).flatMap((a, position) => {
      const api_name = str(a.internal_name);
      const percent = Number(a.player_percent_unlocked);
      return api_name
        ? [
            {
              api_name,
              display_name: str(a.localized_name) ?? api_name,
              description: str(a.localized_desc),
              hidden: a.hidden === true,
              icon_url: icon(a.icon),
              icon_gray_url: icon(a.icon_gray),
              position,
              percent: Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : null,
            },
          ]
        : [];
    }),
  );
  if (published.size > 400) published.clear();
  published.set(appId, { at: Date.now(), items });
  items.catch(() => published.delete(appId));
  return items;
}

/** O que o cliente da Steam gravou neste PC. Vale mesmo com o perfil privado e sem esperar a Steam publicar. */
async function cachedUnlocks(steamId: string, appId: number): Promise<Map<string, number>> {
  const dir = localMode()?.steamDir;
  if (!dir) return new Map();
  try {
    const stats = path.join(dir, "appcache", "stats");
    const [done, schema] = await Promise.all([
      readFile(path.join(stats, `UserGameStats_${accountOf(steamId)}_${appId}.bin`)).then(readUnlocked),
      readFile(path.join(stats, `UserGameStatsSchema_${appId}.bin`)).then(readSchema),
    ]);
    return new Map([...done].flatMap(([key, at]) => (schema.has(key) ? [[schema.get(key)!.apiName, at] as const] : [])));
  } catch {
    // Jogo que nunca abriu neste PC, ou arquivo sendo gravado agora.
    return new Map();
  }
}

export async function publicUnlocks(steamId: string, appId: number, played: boolean): Promise<{ api_name: string; unlocked_at: string | null }[]> {
  const items = await publicAchievements(appId);
  if (items.length === 0) throw new SteamError("no_stats", "Jogo sem conquistas.");
  const here = await cachedUnlocks(steamId, appId);
  const found = new Map<string, number>(here);
  // Quem nunca abriu o jogo não tem o que ler: poupa a fila da Steam.
  if (played || here.size > 0) {
    try {
      const url = `${COMMUNITY}/profiles/${steamId}/stats/${appId}/achievements/?xml=1`;
      const text = await xml(url);
      const problem = tag(text, "error");
      if (problem && /private|privad/i.test(problem)) throw new SteamError("private", "Perfil privado.");
      if (!text.includes("<achievements>")) throw new SteamError("unavailable", "A Steam não devolveu as conquistas deste jogo.");
      // Este endereço escreve os nomes internos em minúsculas.
      const real = new Map(items.map((i) => [i.api_name.toLowerCase(), i.api_name]));
      for (const [, block] of text.matchAll(/<achievement closed="1">([\s\S]*?)<\/achievement>/g)) {
        const name = real.get((tag(block, "apiname") ?? "").toLowerCase());
        if (name) found.set(name, Number(tag(block, "unlockTimestamp")) || found.get(name) || 0);
      }
    } catch (error) {
      // Com o arquivo deste PC em mãos, a página da Steam é um complemento.
      if (!(error instanceof SteamError) || here.size === 0 || error.kind === "rate_limit") throw error;
    }
  }
  return [...found].map(([api_name, at]) => ({ api_name, unlocked_at: at > 0 ? new Date(at * 1000).toISOString() : null }));
}

/** Blocos do localconfig.vdf em texto: { "chave" "valor" "bloco" { … } }. */
export function parseTextVdf(text: string): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  const stack = [root];
  let key: string | null = null;
  for (const m of text.matchAll(/"((?:[^"\\]|\\.)*)"|([{}])/g)) {
    if (m[2] === "{") {
      if (key === null) break;
      const child: Record<string, unknown> = {};
      stack.at(-1)![key] = child;
      stack.push(child);
      key = null;
    } else if (m[2] === "}") {
      if (stack.length > 1) stack.pop();
      key = null;
    } else if (key === null) key = m[1].toLowerCase();
    else {
      stack.at(-1)![key] = m[1];
      key = null;
    }
  }
  return root;
}

/** Horas e data da última partida que o cliente da Steam guarda para a conta neste PC. */
async function clientGames(steamId: string): Promise<Map<number, { playtime: number; recent: number; last: number }>> {
  const dir = localMode()?.steamDir;
  if (!dir) return new Map();
  try {
    const root = parseTextVdf(await readFile(path.join(dir, "userdata", accountOf(steamId), "config", "localconfig.vdf"), "utf8"));
    const apps = ["userlocalconfigstore", "software", "valve", "steam", "apps"].reduce<unknown>((at, k) => dict(at)[k], root);
    return new Map(
      Object.entries(dict(apps)).flatMap(([id, v]) => {
        const a = dict(v);
        const n = (k: string) => Number(a[k]) || 0;
        return /^\d+$/.test(id) && (n("playtime") || n("lastplayed")) ? [[Number(id), { playtime: n("playtime"), recent: n("playtime2wks"), last: n("lastplayed") }] as const] : [];
      }),
    );
  } catch {
    return new Map();
  }
}

/** A lista completa que a página da Steam mostrou no último login feito no programa. */
async function savedGames(steamId: string): Promise<OwnedGame[]> {
  const dir = localMode()?.dir;
  if (!dir) return [];
  try {
    const saved = dict(JSON.parse(await readFile(path.join(dir, "biblioteca.json"), "utf8")));
    if (saved.steamId !== steamId) return [];
    return list(saved.games).flatMap((g) =>
      Number(g.appId) > 0 && str(g.name)
        ? [{ app_id: Number(g.appId), name: str(g.name)!, icon_url: null, playtime: Number(g.playtime) || 0, playtime_2weeks: Number(g.recent) || 0, last_played: Number(g.last) > 0 ? new Date(Number(g.last) * 1000).toISOString() : null, has_stats: true }]
        : [],
    );
  } catch {
    return [];
  }
}

/** Junta a lista do login com o que o cliente sabe. Jogos novos entram pelo cliente, com o nome vindo da loja. */
export async function localGames(steamId: string, known: OwnedGame[]): Promise<OwnedGame[] | null> {
  const [saved, client] = await Promise.all([savedGames(steamId), clientGames(steamId)]);
  const games = new Map([...known, ...saved].map((g) => [g.app_id, g]));
  const unknown = [...client.keys()].filter((id) => !games.has(id));
  for (let i = 0; i < unknown.length; i += 50) {
    for (const item of await storeItems(unknown.slice(i, i + 50), { include_basic_info: true }).catch(() => [])) {
      const id = Number(item.appid ?? item.id);
      // type 0 é jogo; demonstrações, trilhas e ferramentas ficam de fora.
      if (item.visible === true && Number(item.type) === 0 && str(item.name)) games.set(id, { app_id: id, name: str(item.name)!, icon_url: null, playtime: 0, playtime_2weeks: 0, last_played: null, has_stats: true });
    }
  }
  if (games.size === 0) return null;
  return [...games.values()].map((g) => {
    const c = client.get(g.app_id);
    if (!c) return g;
    const last = Math.max(c.last * 1000, g.last_played ? Date.parse(g.last_played) : 0);
    return { ...g, playtime: Math.max(g.playtime, c.playtime), playtime_2weeks: c.recent || g.playtime_2weeks, last_played: last > 0 ? new Date(last).toISOString() : null };
  });
}
