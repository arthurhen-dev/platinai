import "server-only";
import { ARTES } from "@/content/artes";
import { artName, sameGame } from "./arte-nome";

const CATALOG = (process.env.PLATIFY_TEST_ARTE || "https://displaycatalog.mp.microsoft.com").replace(/\/$/, "");
const WAIT = 7000;

/** A arte da loja da Microsoft destes tem moldura, lateral preta ou só o logo: fica a da Steam. */
const AVOID = new Set([2280, 250900, 277430, 287290, 339340, 550320, 716490, 1172620, 1284190, 1367590, 1466860, 1556200, 1996010, 2058190, 2492040, 2951630]);

interface Picture {
  ImagePurpose?: string;
  Width?: number;
  Height?: number;
  Uri?: string;
}
interface Product {
  ProductId?: string;
  Type?: string;
  Title?: string;
  LocalizedProperties?: { ProductTitle?: string; Images?: Picture[] }[];
}

async function ask<T>(path: string, query: Record<string, string>): Promise<T> {
  const url = `${CATALOG}/v7.0/${path}?${new URLSearchParams({ market: "US", languages: "en-US", ...query })}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(WAIT), cache: "no-store" });
  if (!response.ok) throw new Error(`Loja da Microsoft: ${response.status}`);
  return (await response.json()) as T;
}

/** Imagens oficiais do jogo de mesmo nome na loja da Microsoft, que não pede chave. O mais parecido vem primeiro. */
async function pictures(name: string): Promise<Picture[]> {
  const search = async (query: string) =>
    ((await ask<{ Results?: { Products?: Product[] }[] }>("productFamilies/autosuggest", { productFamilyNames: "Games", query })).Results ?? [])
      .flatMap((r) => r.Products ?? [])
      .filter((p) => p.Type === "Game" && p.ProductId && sameGame(name, p.Title ?? "") < 9);
  const clean = name.replace(/[™®©]/g, "").trim();
  let found = await search(clean);
  if (!found.length && artName(clean).base !== artName(clean).full) found = await search(artName(clean).base);
  if (!found.length) return [];
  const { Products } = await ask<{ Products?: Product[] }>("products", { bigIds: found.map((p) => p.ProductId).join(",") });
  return (Products ?? [])
    .map((p) => ({ rank: sameGame(name, p.LocalizedProperties?.[0]?.ProductTitle ?? ""), images: p.LocalizedProperties?.[0]?.Images ?? [] }))
    .sort((a, b) => a.rank - b.rank)
    .flatMap((p) => p.images)
    .filter((i) => i.Uri && i.Width && i.Height);
}

const address = (picture: Picture | undefined) => (picture?.Uri ? picture.Uri.replace(/^(https?:)?\/\//, "https://") : "");

/**
 * Imagem de fundo do jogo. Só arte de divulgação, nunca foto de gameplay, e a de 4K na frente.
 * Vazio = a melhor é a arte da própria Steam (heroUrl). null = não deu para perguntar agora.
 */
export async function findArt(game: { appId: number; name: string; heroUrl: string | null }): Promise<string | null> {
  const known = ARTES.get(game.appId);
  if (known) return known;
  if (AVOID.has(game.appId)) return "";
  try {
    const wide = (await pictures(game.name)).filter((i) => i.ImagePurpose === "SuperHeroArt" && Math.abs(i.Width! / i.Height! - 16 / 9) < 0.03);
    const best = wide.find((i) => i.Width! >= 3840);
    if (best) return address(best);
    // A da Steam com 3840 de largura ganha de uma de 1920.
    return /library_hero_2x/.test(game.heroUrl ?? "") ? "" : address(wide.sort((a, b) => b.Width! - a.Width!)[0]);
  } catch {
    return null;
  }
}

/** Capa em pé, para os poucos jogos sem capa na Steam. */
export async function findPoster(name: string): Promise<string | null> {
  const poster = (await pictures(name).catch(() => [])).find((i) => i.ImagePurpose === "Poster" && Math.abs(i.Width! / i.Height! - 2 / 3) < 0.04);
  return poster ? `${address(poster)}?w=600&h=900&q=90&mode=scale&format=jpg` : null;
}
