import "server-only";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { type SceneGame, type Screen, sharp, sources, stamp } from "./cena";

/**
 * Imagens de fundo nítidas dos jogos da biblioteca, guardadas neste PC no tamanho da tela.
 * O servidor da loja leva mais de um segundo para montar cada uma. Daqui, elas abrem em milésimos, com ou sem internet.
 */
export const FOLDER = "fundos";
const WAIT = 25_000;
const MAX = 25 * 1024 * 1024;
/** Quanto tempo esquecer um jogo que não tem imagem nenhuma. */
const GONE = 6 * 60 * 60 * 1000;
const HOSTS = /^https:\/\/(store-images\.s-microsoft\.com|image\.api\.playstation\.com|([a-z0-9-]+\.)*(steamstatic\.com|akamaihd\.net|steampowered\.com))\//;

const nameOf = (game: SceneGame, screen: Screen) => `${game.appId}-${screen}-${stamp(game)}`;

export function kindOf(data: Uint8Array): string | null {
  const text = (from: number, to: number) => String.fromCharCode(...data.subarray(from, to));
  if (data[0] === 0xff && data[1] === 0xd8) return "image/jpeg";
  if (text(1, 4) === "PNG") return "image/png";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** "sem" = nenhum endereço tem a imagem. "depois" = sem internet ou a loja não respondeu. "cheio" = não coube no disco. */
type Miss = "sem" | "depois";
const running = new Map<string, Promise<Buffer | Miss>>();
const gone = new Map<string, number>();
/** A loja não respondeu por estes agora há pouco: a fila tenta os outros antes, em vez de parar neles. */
const LATER = 5 * 60 * 1000;
const later = new Map<string, number>();
let full = false;

async function download(game: SceneGame, screen: Screen): Promise<Buffer | Miss> {
  for (const url of sources(game).map((u) => sharp(u, screen))) {
    if (!HOSTS.test(url) && !process.env.PLATIFY_TEST_ARTE) continue;
    const response = await fetch(url, { signal: AbortSignal.timeout(WAIT), cache: "no-store" }).catch(() => null);
    // Falha de rede não quer dizer que a melhor imagem não existe: guardar a seguinte seria ficar com a pior para sempre.
    if (!response || response.status === 429 || response.status >= 500) return "depois";
    if (!response.ok) continue;
    const data = await response.arrayBuffer().then(Buffer.from, () => null);
    if (!data) return "depois";
    if (data.length <= MAX && kindOf(data)) return data;
  }
  return "sem";
}

/** A nítida deste jogo: do disco ou, na primeira vez, da loja, já guardando. */
export async function background(root: string, game: SceneGame, screen: Screen): Promise<Buffer | Miss> {
  const folder = path.join(root, FOLDER);
  const name = nameOf(game, screen);
  const file = path.join(folder, name);
  const saved = await readFile(file).catch(() => null);
  if (saved && kindOf(saved)) return saved;
  if (Date.now() - (gone.get(name) ?? 0) < GONE) return "sem";
  // A tela e a fila podem pedir a mesma ao mesmo tempo.
  const same = running.get(name);
  if (same) return same;
  const work = download(game, screen)
    .then(async (data) => {
      if (data === "sem") gone.set(name, Date.now());
      if (typeof data === "string") return data;
      // Escreve ao lado e troca o nome: fechar o programa no meio não deixa uma imagem pela metade.
      const part = `${file}.${process.pid}.parte`;
      full = await mkdir(folder, { recursive: true })
        .then(() => writeFile(part, data))
        .then(() => rename(part, file))
        .then(
          () => false,
          () => rm(part, { force: true }).then(() => true, () => true),
        );
      return data;
    })
    .finally(() => running.delete(name));
  running.set(name, work);
  return work;
}

export interface Progress {
  /** Quantas ainda faltam guardar */
  left: number;
  /** A loja não respondeu ou não há internet: esperar antes de pedir mais */
  wait: boolean;
}

/** Guarda mais algumas, na ordem recebida. Quando não falta nenhuma, apaga as que não são mais da biblioteca nem desta tela. */
export async function saveMore(root: string, games: SceneGame[], screen: Screen, count: number): Promise<Progress> {
  const folder = path.join(root, FOLDER);
  const files = new Set(await readdir(folder).catch(() => []));
  const wanted = games.map((game) => ({ game, name: nameOf(game, screen) }));
  const missing = wanted.filter((w) => !files.has(w.name) && Date.now() - (gone.get(w.name) ?? 0) >= GONE);
  const turn = missing.filter((w) => Date.now() - (later.get(w.name) ?? 0) >= LATER).slice(0, count);
  if (missing.length && !turn.length) return { left: missing.length, wait: true };
  if (!missing.length) {
    const keep = new Set(wanted.map((w) => w.name));
    if (games.length) await Promise.all([...files].filter((f) => !keep.has(f)).map((f) => rm(path.join(folder, f), { force: true }).catch(() => {})));
    return { left: 0, wait: false };
  }
  const got = await Promise.all(turn.map((w) => background(root, w.game, screen)));
  if (full) return { left: 0, wait: false };
  const none = got.every((g) => g === "depois");
  // Nenhum respondeu: é a internet, e não um jogo. Na volta, a ordem continua a mesma.
  if (!none) turn.forEach((w, i) => got[i] === "depois" && later.set(w.name, Date.now()));
  return { left: missing.length - got.filter((g) => g !== "depois").length, wait: none };
}

export const forget = (root: string) => rm(path.join(root, FOLDER), { recursive: true, force: true });
