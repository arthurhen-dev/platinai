/**
 * Lê a página "Todos os jogos" que a Steam mostra à própria pessoa logo depois do login.
 * Só aproveita número, nome, horas e última partida de cada jogo.
 */
const ENTITIES = { "&quot;": '"', "&#34;": '"', "&#39;": "'", "&apos;": "'", "&lt;": "<", "&gt;": ">", "&amp;": "&" };
const decode = (v) => v.replace(/&(?:quot|#34|#39|apos|lt|gt|amp);/g, (m) => ENTITIES[m]);
const minutes = (hours) => Math.round(Number(String(hours ?? "0").replace(/,/g, "")) * 60) || 0;
const id64 = (v) => (/^7656119\d{10}$/.test(v ?? "") ? v : null);

const clean = (steamId, games) => {
  const seen = new Map();
  for (const g of games) {
    const appId = Number(g.appId);
    const name = String(g.name ?? "").trim().slice(0, 200);
    if (Number.isInteger(appId) && appId > 0 && name) seen.set(appId, { appId, name, playtime: Number(g.playtime) || 0, recent: Number(g.recent) || 0, last: Number(g.last) || 0 });
  }
  return steamId && seen.size ? { steamId, games: [...seen.values()] } : null;
};
const fromJson = (g) => ({ appId: g.appid, name: g.name, playtime: g.playtime_forever, recent: g.playtime_2weeks, last: g.rtime_last_played });

/** Devolve { steamId, games } ou null quando a página não traz a lista. */
function parseLibrary(text) {
  if (text.includes("<gamesList>")) {
    const field = (block, name) => {
      const m = new RegExp(`<${name}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))\\s*</${name}>`).exec(block);
      return m ? (m[1] ?? decode(m[2])).trim() : null;
    };
    const games = [...text.matchAll(/<game>([\s\S]*?)<\/game>/g)].map(([, b]) => ({ appId: field(b, "appID"), name: field(b, "name"), playtime: minutes(field(b, "hoursOnRecord")), recent: minutes(field(b, "hoursLast2Weeks")) }));
    return clean(id64(field(text, "steamID64")), games);
  }
  const attribute = /data-profile-gameslist="([^"]+)"/.exec(text);
  if (attribute) {
    try {
      const data = JSON.parse(decode(attribute[1]));
      const found = clean(id64(data.strSteamId), (data.rgGames ?? []).map(fromJson));
      if (found) return found;
    } catch {
      // Formato mudou: tenta o caminho geral abaixo.
    }
  }
  // Página nova da Steam: os mesmos dados vêm dentro de um texto JSON, com as aspas protegidas uma ou mais vezes.
  let flat = text;
  for (let i = 0; i < 4 && /\\+"appid\\+"/.test(flat); i++) flat = flat.replace(/\\(["\\])/g, "$1");
  const steamId = id64(/(?:g_steamID\s*=\s*"|"(?:strSteamId|steamid)":")(7656119\d{10})"/.exec(flat)?.[1]);
  const games = [];
  for (const m of flat.matchAll(/\{"appid":\d+,"name":"(?:[^"\\]|\\.)*"[^{}]*?"playtime_forever":\d+[^{}]*\}/g)) {
    try {
      games.push(fromJson(JSON.parse(m[0])));
    } catch {
      // Um item quebrado não derruba os outros.
    }
  }
  return clean(steamId, games);
}

module.exports = { parseLibrary };
