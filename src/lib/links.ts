/** Links de pesquisa. Eles levam a buscas, não a guias confirmados. */
export function searchLinks(game: string, achievement?: string) {
  const q = encodeURIComponent;
  const term = achievement ? `${game} ${achievement}` : game;
  return [
    { label: "Vídeos no YouTube", url: `https://www.youtube.com/results?search_query=${q(`${term} conquista guia`)}` },
    { label: "TrueSteamAchievements", url: `https://www.google.com/search?q=${q(`site:truesteamachievements.com ${term}`)}` },
    { label: "Pesquisa no Google", url: `https://www.google.com/search?q=${q(`"${game}" ${achievement ?? ""} achievement guide`)}` },
  ];
}

export const storeHref = (appId: number) => `https://store.steampowered.com/app/${appId}/`;
export const missableSearch = (game: string) => `https://www.google.com/search?q=${encodeURIComponent(`"${game}" missable achievements`)}`;
/** O site não oferece os tempos a outros programas: o app abre a pesquisa dele, já com o nome do jogo. */
export const timeHref = (game: string) => `https://howlongtobeat.com/?q=${encodeURIComponent(game.replace(/[™®©]/g, "").replace(/\s+/g, " ").trim())}`;
export const gameHref = (appId: number) => `/jogo/${appId}`;
export const achievementHref = (appId: number, apiName: string) => `/jogo/${appId}/${encodeURIComponent(apiName)}`;
