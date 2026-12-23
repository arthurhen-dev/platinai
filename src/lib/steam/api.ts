import "server-only";
import { env, localMode } from "../env";
import { publicAchievements, publicPlayer } from "./local";

const API = (process.env.PLATIFY_TEST_API || "https://api.steampowered.com").replace(/\/$/, "");
const ASSETS = "https://shared.cloudflare.steamstatic.com/store_item_assets/";

export class SteamError extends Error {
  constructor(
    public kind: "key" | "private" | "no_stats" | "rate_limit" | "unavailable",
    message: string,
  ) {
    super(message);
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function call(path: string, params: Record<string, string | number>, retries = 2): Promise<{ status: number; body: unknown }> {
  const url = new URL(`${API}/${path}/`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    try {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(12_000) });
      status = res.status;
      // 400/403 trazem um corpo que explica o motivo; quem chama decide.
      if (res.ok || status === 400 || status === 403) {
        return { status, body: await res.json().catch(() => null) };
      }
      if (status === 401) throw new SteamError("key", "A Steam recusou a chave de API.");
    } catch (error) {
      if (error instanceof SteamError) throw error;
    }
    if (attempt >= retries) {
      // A URL contém a chave: nunca entra na mensagem de erro.
      throw new SteamError(status === 429 ? "rate_limit" : "unavailable", `Steam indisponível em ${path} (HTTP ${status || "sem resposta"}).`);
    }
    await wait((status === 429 ? 2000 : 500) * 2 ** attempt);
  }
}

const key = () => {
  const k = env().steamKey;
  if (!k) throw new SteamError("key", "STEAM_API_KEY não configurada.");
  return k;
};

export type Dict = Record<string, unknown>;
export const dict = (v: unknown): Dict => (v && typeof v === "object" ? (v as Dict) : {});
export const list = (v: unknown): Dict[] => (Array.isArray(v) ? (v as Dict[]) : []);
export const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const unix = (v: unknown) => (Number(v) > 0 ? new Date(Number(v) * 1000).toISOString() : null);

export async function getPlayer(steamId: string) {
  if (localMode()) return publicPlayer(steamId);
  const { status, body } = await call("ISteamUser/GetPlayerSummaries/v2", { key: key(), steamids: steamId });
  if (status === 403) throw new SteamError("key", "A Steam recusou a chave de API.");
  const p = list(dict(dict(body).response).players)[0];
  if (!p) return null;
  return {
    name: str(p.personaname) ?? "Jogador",
    avatarUrl: str(p.avatarfull) ?? str(p.avatar),
    isPublic: Number(p.communityvisibilitystate) === 3,
    // Só vem preenchido quando o perfil é público e há um jogo aberto.
    playingAppId: /^\d+$/.test(String(p.gameid ?? "")) ? Number(p.gameid) : null,
  };
}

/** Quem está jogando o quê agora. A Steam aceita até 100 contas por consulta. */
export async function getPlaying(steamIds: string[]): Promise<Map<string, number>> {
  const { status, body } = await call("ISteamUser/GetPlayerSummaries/v2", { key: key(), steamids: steamIds.join(",") });
  if (status === 403) throw new SteamError("key", "A Steam recusou a chave de API.");
  return new Map(
    list(dict(dict(body).response).players).flatMap((p) => (/^\d+$/.test(String(p.gameid ?? "")) ? [[String(p.steamid), Number(p.gameid)] as const] : [])),
  );
}

export interface OwnedGame {
  app_id: number;
  name: string;
  icon_url: string | null;
  playtime: number;
  playtime_2weeks: number;
  last_played: string | null;
  has_stats: boolean;
}

/** Devolve null quando os detalhes dos jogos estão privados (a Steam responde com um objeto vazio). */
export async function getOwnedGames(steamId: string): Promise<OwnedGame[] | null> {
  const { status, body } = await call("IPlayerService/GetOwnedGames/v1", {
    key: key(),
    steamid: steamId,
    include_appinfo: 1,
    include_played_free_games: 1,
    skip_unvetted_apps: 0,
  });
  if (status !== 200) throw new SteamError("key", "A Steam recusou a chave de API.");
  const response = dict(dict(body).response);
  if (response.game_count === undefined && response.games === undefined) return null;
  return list(response.games).map((g) => ({
    app_id: Number(g.appid),
    name: str(g.name) ?? `App ${g.appid}`,
    icon_url: str(g.img_icon_url)
      ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg`
      : null,
    playtime: Number(g.playtime_forever) || 0,
    playtime_2weeks: Number(g.playtime_2weeks) || 0,
    last_played: unix(g.rtime_last_played),
    has_stats: Boolean(g.has_community_visible_stats),
  }));
}

export interface SchemaItem {
  api_name: string;
  display_name: string;
  description: string | null;
  hidden: boolean;
  icon_url: string | null;
  icon_gray_url: string | null;
  position: number;
}

/** Descrições das conquistas ocultas: o esquema comum da Steam não traz, este endereço oficial traz. */
async function getDescriptions(appId: number): Promise<Map<string, string>> {
  const { body } = await call("IPlayerService/GetGameAchievements/v1", { appid: appId, language: env().steamLanguage }, 1);
  return new Map(
    list(dict(dict(body).response).achievements).flatMap((a) => {
      const text = str(a.localized_desc);
      return text ? [[String(a.internal_name), text] as const] : [];
    }),
  );
}

export async function getSchema(appId: number): Promise<SchemaItem[]> {
  if (localMode()) return (await publicAchievements(appId)).map((a) => ({ api_name: a.api_name, display_name: a.display_name, description: a.description, hidden: a.hidden, icon_url: a.icon_url, icon_gray_url: a.icon_gray_url, position: a.position }));
  const [{ status, body }, texts] = await Promise.all([
    call("ISteamUserStats/GetSchemaForGame/v2", { key: key(), appid: appId, l: env().steamLanguage }),
    getDescriptions(appId).catch(() => new Map<string, string>()),
  ]);
  if (status === 403) throw new SteamError("key", "A Steam recusou a chave de API.");
  const items = list(dict(dict(dict(body).game).availableGameStats).achievements);
  return items.flatMap((a, position) => {
    const api_name = str(a.name);
    if (!api_name) return [];
    return {
      api_name,
      display_name: str(a.displayName) ?? api_name,
      description: str(a.description) ?? texts.get(api_name) ?? null,
      hidden: Number(a.hidden) === 1,
      icon_url: str(a.icon),
      icon_gray_url: str(a.icongray),
      position,
    };
  });
}

export async function getRarity(appId: number): Promise<{ name: string; percent: number }[]> {
  if (localMode()) return (await publicAchievements(appId)).flatMap((a) => (a.percent === null ? [] : [{ name: a.api_name, percent: a.percent }]));
  const { body } = await call("ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2", { gameid: appId });
  // "percent" pode vir como número ou texto.
  return list(dict(dict(body).achievementpercentages).achievements).flatMap((a) => {
    const name = str(a.name);
    const percent = Number(a.percent);
    return name && Number.isFinite(percent) ? { name, percent: Math.min(100, Math.max(0, percent)) } : [];
  });
}

export async function getUnlocks(steamId: string, appId: number): Promise<{ api_name: string; unlocked_at: string | null }[]> {
  const { status, body } = await call("ISteamUserStats/GetPlayerAchievements/v1", {
    key: key(),
    steamid: steamId,
    appid: appId,
    l: env().steamLanguage,
  });
  const stats = dict(dict(body).playerstats);
  if (stats.success !== true) {
    const reason = String(stats.error ?? "").toLowerCase();
    if (reason.includes("not public") || (status === 403 && !reason)) throw new SteamError("private", "Perfil privado.");
    if (reason.includes("no stats")) throw new SteamError("no_stats", "Jogo sem conquistas.");
    throw new SteamError("unavailable", "A Steam não devolveu as conquistas deste jogo.");
  }
  return list(stats.achievements)
    .filter((a) => Number(a.achieved) === 1)
    .map((a) => ({ api_name: String(a.apiname), unlocked_at: unix(a.unlocktime) }));
}

let tagNames: { at: number; names: Map<number, string> } | null = null;

/** Nomes das tags da loja em português. Mudam raramente: valem por um dia. */
async function getTagNames(): Promise<Map<number, string>> {
  if (tagNames && Date.now() - tagNames.at < 86_400_000) return tagNames.names;
  const { body } = await call("IStoreService/GetMostPopularTags/v1", { language: env().steamLanguage }, 1);
  const names = new Map(list(dict(dict(body).response).tags).flatMap((t) => (Number(t.tagid) && str(t.name) ? [[Number(t.tagid), str(t.name)!] as const] : [])));
  if (names.size) tagNames = { at: Date.now(), names };
  return names;
}

export const storeItems = async (appIds: number[], data_request: Dict) => {
  const input = { ids: appIds.map((appid) => ({ appid })), context: { language: env().steamLanguage, country_code: "BR" }, data_request };
  const { body } = await call("IStoreBrowseService/GetItems/v1", { input_json: JSON.stringify(input) }, 0);
  return list(dict(dict(body).response).store_items);
};

/** Imagens e tags oficiais. São um complemento: se falhar, a interface usa endereços padrão e depois uma capa gerada. */
export async function getStore(appIds: number[]) {
  const [found, names] = await Promise.all([storeItems(appIds, { include_assets: true, include_screenshots: true, include_tag_count: 10 }), getTagNames().catch(() => new Map<number, string>())]);
  return found.flatMap((item) => {
    const assets = dict(item.assets);
    const format = str(assets.asset_url_format);
    const file = (...options: unknown[]) => {
      const name = options.map(str).find(Boolean);
      return format && name ? ASSETS + format.replace("${FILENAME}", name) : null;
    };
    const app_id = Number(item.appid ?? item.id);
    if (!format || !app_id) return [];
    const tags = list(item.tags)
      .sort((a, b) => Number(b.weight) - Number(a.weight))
      .flatMap((t) => names.get(Number(t.tagid)) ?? [])
      .slice(0, 8);
    // A primeira imagem da loja, em 16:9. As de nome numérico são antigas e pequenas; as adultas ficam de fora.
    const shot = list(dict(item.screenshots).all_ages_screenshots)
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
      .map((s) => str(s.filename))
      .find((name) => name && /\/ss_[0-9a-f]+\.jpg/.test(name));
    return {
      app_id,
      name: str(item.name),
      cover_url: file(assets.library_capsule),
      header_url: file(assets.header),
      // A versão 2x tem 3840 px de largura.
      hero_url: file(assets.library_hero_2x, assets.library_hero),
      wide_url: shot ? ASSETS + shot : "",
      tags,
    };
  });
}

/** Preço de agora na loja brasileira, para quem ainda não tem o jogo. */
export async function getOffer(appId: number): Promise<{ price: string | null; discount: number; free: boolean } | null> {
  const item = (await storeItems([appId], { include_basic_info: true }))[0];
  if (!item) return null;
  const option = dict(item.best_purchase_option);
  return { price: str(option.formatted_final_price), discount: Number(option.discount_pct) || 0, free: item.is_free === true };
}

/** Busca na loja inteira da Steam, para jogos fora da biblioteca. */
export async function searchStore(term: string): Promise<{ appId: number; name: string }[]> {
  const url = new URL("https://store.steampowered.com/api/storesearch/");
  url.search = new URLSearchParams({ term, l: env().steamLanguage, cc: "BR" }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), next: { revalidate: 86_400 } });
  if (!res.ok) throw new SteamError("unavailable", "A busca da Steam não respondeu.");
  return list(dict(await res.json()).items).flatMap((i) => (i.type === "app" && Number(i.id) > 0 && str(i.name) ? [{ appId: Number(i.id), name: str(i.name)! }] : []));
}
