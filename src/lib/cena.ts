/** Endereços da imagem de fundo de um jogo. Serve à tela e ao servidor, que guarda as nítidas no PC. */

export const cdn = (appId: number, file: string) => `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/${file}`;

export interface SceneGame {
  appId: number;
  heroUrl: string | null;
  wideUrl: string | null;
}

/**
 * A mesma imagem em mais de um tamanho: o navegador baixa a que a tela mostra ponto a ponto, até 3840 px.
 * Maior que a tela não aparece melhor, e abrir uma de 4K em tela de 2560 leva o dobro do tempo.
 * A PlayStation só entrega 1920 e 3840: pedindo 2560, ela manda a de 4K.
 * A faixa da Steam é três vezes mais larga que alta e sobra dos lados, então pede sempre a grande.
 * `light` é a mesma imagem bem menor, que abre na hora: é a que aparece enquanto a pessoa passa pelos jogos.
 */
export function scene(url: string): { src: string; srcSet?: string; sizes?: string; soft: string; light: string } {
  const at = (small: string, large: string, soft: string, light: string, { middle = "", sizes = "100vw" } = {}) => ({ src: small, srcSet: `${small} 1920w, ${middle && `${middle} 2560w, `}${large} 3840w`, sizes, soft, light });
  if (/\/\/store-images\.s-microsoft\.com\//.test(url)) {
    const size = (w: number, h: number) => `${url}?w=${w}&h=${h}&q=90&mode=scale&format=jpg`;
    return at(size(1920, 1080), size(3840, 2160), size(1280, 720), size(960, 540), { middle: size(2560, 1440) });
  }
  if (/\/\/image\.api\.playstation\.com\//.test(url)) {
    const size = (w: number) => `${url}?w=${w}&thumb=false`;
    return at(size(1920), size(3840), size(1280), size(960));
  }
  if (url.includes("library_hero_2x.")) {
    const small = url.replace("library_hero_2x.", "library_hero.");
    return at(small, url, small, small, { sizes: "175vw" });
  }
  return { src: url, soft: url, light: url };
}

/** Larguras de tela para as quais uma imagem é guardada. Uma por jogo: a da tela da pessoa. */
export const SCREENS = [1920, 2560, 3840] as const;
export type Screen = (typeof SCREENS)[number];
export const SCREEN_COOKIE = "platin_tela";
export const parseScreen = (value: unknown): Screen | null => SCREENS.find((s) => s === Number(value)) ?? null;
/** A menor que cobre a tela inteira. Uma folga pequena não justifica a de cima. */
export const screenFor = (pixels: number): Screen => SCREENS.find((s) => s >= pixels - 160) ?? 3840;

/** O endereço da nítida em um tamanho só, em vez de deixar o navegador escolher. */
export function sharp(url: string, screen: Screen): string {
  const { src, srcSet } = scene(url);
  if (!srcSet) return src;
  const sizes = srcSet.split(", ").map((part) => ({ url: part.slice(0, part.lastIndexOf(" ")), width: Number.parseInt(part.slice(part.lastIndexOf(" ") + 1), 10) }));
  if (url.includes("library_hero_2x.")) return url;
  return (sizes.find((s) => s.width >= screen) ?? sizes[sizes.length - 1]).url;
}

/** De onde a nítida pode vir, na ordem da tela, sem o recorte pequeno do topo da loja. */
export const sources = (game: SceneGame) => [...new Set([game.wideUrl, game.heroUrl, cdn(game.appId, "library_hero_2x.jpg"), cdn(game.appId, "library_hero.jpg")].filter((u): u is string => Boolean(u)))];

/** Muda quando a arte do jogo muda: a guardada antes deixa de valer. */
export function stamp(game: SceneGame): string {
  let h = 2166136261;
  for (const ch of `${game.wideUrl ?? ""}|${game.heroUrl ?? ""}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(36);
}

export const savedScene = (game: SceneGame, screen: Screen) => `/api/fundo?jogo=${game.appId}&tela=${screen}&v=${stamp(game)}`;
