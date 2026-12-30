import "server-only";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { readSchema, readUnlocked } from "../../../desktop/src/unlocks.cjs";
import { env, localMode } from "../env";
import { readPublicPage } from "./pagina";
import { call, dict, list, SteamError, storeItems, str, type OwnedGame, type SchemaItem } from "./api";

/**
 * A Steam sem chave de API, para o programa de PC: o perfil público da pessoa, o que a Steam publica sobre cada jogo
 * e os arquivos que o cliente da Steam já guarda neste computador. Nada aqui usa senha, sessão ou chave.
 */
const COMMUNITY = process.env.PLATIFY_TEST_COMMUNITY || "https://steamcommunity.com";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const accountOf = (steamId: string) => String(BigInt(steamId) - BigInt("76561197960265728"));

/**
 * Fila das páginas da comunidade. Vai em paralelo enquanto a Steam aceita; se ela pedir calma (429), para um pouco
 * e segue bem mais devagar. Quem abriu um jogo agora passa na frente.
 */
const COOL = 45_000;
interface Line {
  waiting: (() => void)[];
  active: number;
  slots: number;
  gap: number;
  last: number;
  until: number;
  /** Respostas boas desde o último pedido de calma: aos poucos a fila volta a acelerar. */
  good: number;
  timer: ReturnType<typeof setTimeout> | null;
}
// O Next pode carregar este arquivo mais de uma vez; a fila é uma só.
const line: Line = ((globalThis as unknown as { platinLine?: Line }).platinLine ??= { waiting: [], active: 0, slots: 4, gap: 120, last: 0, until: 0, good: 0, timer: null });
/** Quanto falta, em ms, para a comunidade aceitar consultas de novo. */
export const cooling = () => Math.max(0, line.until - Date.now());

function pump() {
  if (line.timer || line.waiting.length === 0 || line.active >= line.slots) return;
  const delay = Math.max(0, line.last + line.gap - Date.now());
  line.timer = setTimeout(() => {
    line.timer = null;
    line.last = Date.now();
    line.active++;
    line.waiting.shift()?.();
    pump();
  }, delay);
}
function queue<T>(run: () => Promise<T>, first: boolean): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const go = () =>
      void run()
        .then(resolve, reject)
        .finally(() => {
          line.active--;
          pump();
        });
    if (first) line.waiting.unshift(go);
    else line.waiting.push(go);
    pump();
  });
}

async function xml(url: string, first = false): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    if (cooling() && !first) throw new SteamError("rate_limit", "A Steam pediu para esperar.");
    let status = 0;
    try {
      const res = await queue(() => fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) }), first);
      status = res.status;
      if (res.ok) {
        if (line.slots < 4 && ++line.good % 10 === 0) Object.assign(line, { slots: line.slots + 1, gap: Math.max(120, line.gap / 2) });
        return await res.text();
      }
    } catch {
      // Sem resposta: tenta de novo abaixo.
    }
    if (status === 429) {
      Object.assign(line, { slots: 1, gap: 1200, until: Date.now() + COOL, good: 0 });
      throw new SteamError("rate_limit", "A Steam pediu para esperar (HTTP 429).");
    }
    if (attempt >= 2) throw new SteamError("unavailable", `A Steam não respondeu (HTTP ${status || "sem resposta"}).`);
    await wait(800 * 2 ** attempt);
  }
}
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (v: string) => v.replace(/&(?:#(\d+)|(amp|lt|gt|quot|apos));/g, (_, n, name) => (n ? String.fromCodePoint(Number(n)) : ENTITIES[name]));
const tag = (text: string, name: string) => {
  const m = new RegExp(`<${name}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))\\s*</${name}>`).exec(text);
  return m ? (m[1] ?? plain(m[2])).trim() || null : null;
};

export async function publicPlayer(steamId: string) {
  const text = await xml(`${COMMUNITY}/profiles/${steamId}/?xml=1`, true);
  const head = text.split("<mostPlayedGames>")[0];
  if (!head.includes("<steamID64>")) return null;
  const image = tag(head, "avatarFull");
  return { name: tag(head, "steamID") ?? "Jogador", avatarUrl: image?.startsWith("https://") ? image : null, isPublic: tag(head, "privacyState") === "public", playingAppId: null };
}

const iconOf = (appId: number, file: unknown) =>
  typeof file === "string" && /^[\w-]+\.(jpg|png)$/i.test(file) ? `https://shared.fastly.steamstatic.com/community_assets/images/apps/${appId}/${file}` : null;

/** O que a Steam publica sobre as conquistas de um jogo: nomes e descrições em português, ícones e raridade. */
const published = new Map<number, { at: number; items: Promise<(SchemaItem & { percent: number | null })[]> }>();
export function publicAchievements(appId: number) {
  const hit = published.get(appId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.items;
  const icon = (file: unknown) => iconOf(appId, file);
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
async function cachedUnlocks(steamId: string, appId: number): Promise<{ done: Map<string, number>; items: SchemaItem[]; at: number } | null> {
  const dir = statsDir();
  if (!dir) return null;
  try {
    const mine = path.join(dir, `UserGameStats_${accountOf(steamId)}_${appId}.bin`);
    const [done, schema, { mtimeMs }] = await Promise.all([readFile(mine).then(readUnlocked), readFile(path.join(dir, `UserGameStatsSchema_${appId}.bin`)).then(readSchema), stat(mine)]);
    return { done: new Map([...done].flatMap(([key, at]) => (schema.has(key) ? [[schema.get(key)!.apiName, at] as const] : []))), items: schemaItems(appId, schema), at: mtimeMs };
  } catch {
    // Jogo que nunca abriu neste PC, ou arquivo sendo gravado agora.
    return null;
  }
}
const statsDir = () => {
  const dir = localMode()?.steamDir;
  return dir ? path.join(dir, "appcache", "stats") : null;
};
const schemaItems = (appId: number, schema: ReturnType<typeof readSchema>): SchemaItem[] =>
  [...schema.values()].map((a, position) => ({ api_name: a.apiName, display_name: a.name, description: a.description || null, hidden: a.hidden, icon_url: iconOf(appId, a.icon), icon_gray_url: iconOf(appId, a.iconGray), position }));
const moment = (seconds: number) => (seconds > 0 ? new Date(seconds * 1000).toISOString() : null);

/** Tudo que dá para saber sem internet sobre estes jogos: a lista de conquistas e as que já estão feitas. */
export async function gamesHere(steamId: string, games: { app_id: number; played: boolean }[]) {
  const dir = statsDir();
  const names = new Set(dir ? await readdir(dir).catch(() => [] as string[]) : []);
  const out: { app_id: number; schema: SchemaItem[]; unlocks: { api_name: string; unlocked_at: string | null }[] }[] = [];
  for (const { app_id, played } of games) {
    if (!names.has(`UserGameStatsSchema_${app_id}.bin`)) continue;
    if (names.has(`UserGameStats_${accountOf(steamId)}_${app_id}.bin`)) {
      const here = await cachedUnlocks(steamId, app_id);
      if (here?.items.length) out.push({ app_id, schema: here.items, unlocks: [...here.done].map(([api_name, at]) => ({ api_name, unlocked_at: moment(at) })) });
    } else if (!played) {
      const items = await readFile(path.join(dir!, `UserGameStatsSchema_${app_id}.bin`)).then((b) => schemaItems(app_id, readSchema(b)), () => []);
      if (items.length) out.push({ app_id, schema: items, unlocks: [] });
    }
  }
  return out;
}

/** Só os números de cada jogo: o resumo da página do login e o que o cliente da Steam guarda. */
export async function countsHere(steamId: string): Promise<{ app_id: number; unlocked: number; total: number }[]> {
  const { dir, steamDir } = localMode() ?? {};
  const read = async (file: string) => JSON.parse(await readFile(file, "utf8")) as unknown;
  const valid = (v: { app_id: number; unlocked: number; total: number }) => v.app_id > 0 && v.total > 0 && v.unlocked >= 0;
  const [page, client] = await Promise.all([
    dir ? read(path.join(dir, "biblioteca.json")).then((v) => (dict(v).steamId === steamId ? list(dict(v).progress).map((p) => ({ app_id: Number(p.appId), unlocked: Number(p.unlocked), total: Number(p.total) })) : []), () => []) : [],
    steamDir
      ? read(path.join(steamDir, "userdata", accountOf(steamId), "config", "librarycache", "achievement_progress.json")).then(
          (v) => ((dict(v).mapCache ?? []) as unknown[]).map((e) => dict(Array.isArray(e) ? e[1] : null)).map((p) => ({ app_id: Number(p.appid), unlocked: Number(p.unlocked), total: Number(p.total) })),
          () => [],
        )
      : [],
  ]);
  const best = new Map<number, { app_id: number; unlocked: number; total: number }>();
  for (const c of [...client, ...page].filter(valid)) if (!best.has(c.app_id) || best.get(c.app_id)!.unlocked <= c.unlocked) best.set(c.app_id, c);
  return [...best.values()];
}

/** `lastPlayed`: com o arquivo da Steam mais novo que a última partida, este PC já sabe tudo e a página não é consultada. */
export async function publicUnlocks(steamId: string, appId: number, played: boolean, { lastPlayed = null as string | null, first = false, had = false } = {}): Promise<{ api_name: string; unlocked_at: string | null }[]> {
  const items = await publicAchievements(appId);
  if (items.length === 0) throw new SteamError("no_stats", "Jogo sem conquistas.");
  const cached = await cachedUnlocks(steamId, appId);
  const here = cached?.done ?? new Map<string, number>();
  const found = new Map<string, number>(here);
  const complete = cached !== null && !first && lastPlayed !== null && cached.at >= Date.parse(lastPlayed);
  // Quem nunca abriu o jogo não tem o que ler: poupa a fila da Steam.
  if (!complete && (played || here.size > 0)) {
    try {
      const url = `${COMMUNITY}/profiles/${steamId}/stats/${appId}/achievements/?xml=1`;
      const text = await xml(url, first);
      const page = readPublicPage(text);
      if (page.status === "private") throw new SteamError("private", "Perfil privado.");
      // Uma resposta vazia não apaga o que já foi lido antes.
      if (page.status === "unknown" || (page.blank && had)) throw new SteamError("unavailable", "A Steam não devolveu as conquistas deste jogo.");
      // O XML escreve os nomes internos em minúsculas.
      const real = new Map(items.map((i) => [i.api_name.toLowerCase(), i.api_name]));
      for (const { apiName, at } of page.unlocks) {
        const name = real.get(apiName.toLowerCase());
        if (name) found.set(name, at || found.get(name) || 0);
      }
    } catch (error) {
      // Com o arquivo deste PC em mãos, a página da Steam é um complemento.
      if (!(error instanceof SteamError) || cached === null || (error.kind === "rate_limit" && !first)) throw error;
    }
  }
  return [...found].map(([api_name, at]) => ({ api_name, unlocked_at: moment(at) }));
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
  const asked: Promise<void>[] = [];
  for (let i = 0; i < unknown.length; i += 50) {
    asked.push(
      storeItems(unknown.slice(i, i + 50), { include_basic_info: true }).then(
        (items) => {
          for (const item of items) {
            const id = Number(item.appid ?? item.id);
            // type 0 é jogo; demonstrações, trilhas e ferramentas ficam de fora.
            if (item.visible === true && Number(item.type) === 0 && str(item.name)) games.set(id, { app_id: id, name: str(item.name)!, icon_url: null, playtime: 0, playtime_2weeks: 0, last_played: null, has_stats: true });
          }
        },
        () => {},
      ),
    );
  }
  // Com a lista do login em mãos, os que faltam não seguram a abertura: entram na próxima leitura.
  await (games.size ? Promise.race([Promise.all(asked), wait(2500)]) : Promise.all(asked));
  if (games.size === 0) return null;
  return [...games.values()].map((g) => {
    const c = client.get(g.app_id);
    if (!c) return g;
    const last = Math.max(c.last * 1000, g.last_played ? Date.parse(g.last_played) : 0);
    return { ...g, playtime: Math.max(g.playtime, c.playtime), playtime_2weeks: c.recent || g.playtime_2weeks, last_played: last > 0 ? new Date(last).toISOString() : null };
  });
}
