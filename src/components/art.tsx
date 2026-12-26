"use client";
/* eslint-disable @next/next/no-img-element -- capas vêm da CDN da Steam, com troca automática quando falham */

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Mark } from "./logo";
import { useFreshArt } from "./repair-art";

type Palette = [bg: string, far: string, mid: string, near: string];
const PALETTES: Palette[] = [
  ["#1c2a2e", "#2f484c", "#5d8079", "#d9c79a"],
  ["#1d1a2b", "#352f52", "#6a5f9c", "#d8cdf0"],
  ["#14243a", "#22436a", "#4b7fae", "#e8dcc0"],
  ["#2a1a16", "#5a2e22", "#a8573a", "#e9c49a"],
  ["#1f2416", "#3d4a26", "#7d8a45", "#f0d98a"],
  ["#10201f", "#1d4240", "#3f8a80", "#cfeee2"],
  ["#1a2029", "#33424f", "#7f97a3", "#e6e3da"],
  ["#12121f", "#282a55", "#6468b8", "#f2b98c"],
  ["#1a1012", "#451c22", "#8c3a3f", "#e7a08c"],
  ["#23201a", "#4c4230", "#948058", "#ede0bd"],
];

const poly = (p: number[][]) => p.map((q) => q.join(",")).join(" ");
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const MOTIFS: ((c: Palette) => React.ReactNode)[] = [
  // curvas de nível
  (c) => range(9).map((i) => (
    <path key={i} d={`M${150 - i * 22},${250 + i * 9} C${120 - i * 30},${120 - i * 24} ${230 + i * 22},${110 - i * 20} ${205 + i * 24},${255 + i * 4} S${190 - i * 12},${350 + i * 24} ${150 - i * 22},${250 + i * 9}Z`} fill={i === 0 ? c[3] : "none"} stroke={i % 3 ? c[1] : c[2]} strokeWidth={i % 3 ? 1.5 : 3} />
  )),
  // estilhaços
  (c) => [[[150, 40], [220, 210], [160, 300]], [[150, 40], [160, 300], [80, 220]], [[60, 120], [100, 330], [30, 300]], [[240, 130], [280, 320], [200, 340]], [[120, 280], [190, 260], [170, 420]]].map((p, i) => (
    <polygon key={i} points={poly(p)} fill={[c[2], c[1], c[1], c[2], c[3]][i]} opacity={i === 4 ? 0.9 : 0.95} />
  )),
  // serra
  (c) => <>
    <circle cx="205" cy="120" r="42" fill={c[3]} />
    <path d="M0 250 L70 170 L130 230 L200 150 L300 250 V450 H0Z" fill={c[1]} />
    <path d="M0 320 L90 230 L170 300 L240 250 L300 300 V450 H0Z" fill={c[2]} />
    <path d="M110 450 C130 390 230 380 190 330 S110 310 140 285" stroke={c[3]} strokeWidth="7" fill="none" />
  </>,
  // mar
  (c) => <>
    <rect x="146" y="90" width="8" height="150" fill={c[3]} />
    <path d="M154 95 L235 215 H154Z M146 120 L85 215 H146Z" fill={c[2]} />
    {range(5).map((i) => <path key={i} d={`M-20 ${250 + i * 42} q40 -26 80 0 t80 0 t80 0 t80 0 t80 0 V450 H-20Z`} fill={i % 2 ? c[1] : c[2]} opacity={0.55 + i * 0.1} />)}
  </>,
  // lanternas
  (c) => <>
    <path d="M-10 90 Q150 190 310 80 M-10 200 Q160 300 310 190" stroke={c[1]} strokeWidth="3" fill="none" />
    {[[60, 140, 22], [150, 160, 30], [245, 128, 20], [80, 256, 26], [190, 262, 36]].map(([x, y, r], i) => <g key={i}><circle cx={x} cy={y} r={r * 1.7} fill={c[2]} opacity=".28" /><circle cx={x} cy={y} r={r} fill={i % 2 ? c[3] : c[2]} /></g>)}
    <path d="M0 380 Q80 330 160 370 T300 360 V450 H0Z" fill={c[1]} />
  </>,
  // câmaras
  (c) => range(20).map((i) => {
    const x = (i % 4) * 66 + 24;
    const y = Math.floor(i / 4) * 66 + 60;
    return <rect key={i} x={x} y={y} width="54" height="54" fill={[c[1], c[2], c[1], c[1], c[3], c[1], c[2]][(i * 5) % 7]} />;
  }),
  // órbitas
  (c) => <>
    {[150, 112, 76].map((r, i) => <circle key={r} cx="150" cy="200" r={r} stroke={i === 1 ? c[2] : c[1]} strokeWidth="3" fill="none" />)}
    <circle cx="150" cy="200" r="38" fill={c[3]} /><circle cx="262" cy="200" r="13" fill={c[2]} /><circle cx="97" cy="146" r="8" fill={c[3]} /><circle cx="44" cy="306" r="17" fill={c[2]} />
  </>,
  // corredor
  (c) => <>
    {range(6).map((i) => <rect key={i} x={i * 24 + 4} y={i * 32 + 10} width={292 - i * 48} height={400 - i * 58} fill={i % 2 ? c[1] : c[0]} stroke={c[2]} strokeOpacity=".5" />)}
    <rect x="132" y="180" width="36" height="74" fill={c[3]} />
  </>,
  // torres
  (c) => <>
    <circle cx="80" cy="110" r="30" fill={c[3]} />
    {[[30, 230, 44], [84, 170, 50], [144, 120, 56], [210, 200, 60]].map(([x, y, w], i) => <g key={i}><rect x={x} y={y} width={w} height="330" fill={i % 2 ? c[2] : c[1]} /><path d={`M${x - 5} ${y} h${w + 10} l-${w / 2 + 5} -${w * 0.8}Z`} fill={i % 2 ? c[1] : c[2]} /></g>)}
  </>,
  // sinal
  (c) => <>
    {range(6).map((i) => <path key={i} d={`M${150 - 30 - i * 24} ${230 - i * 6} A${34 + i * 25} ${34 + i * 25} 0 0 1 ${180 + i * 24} ${230 - i * 6}`} stroke={i % 2 ? c[1] : c[2]} strokeWidth="8" fill="none" />)}
    <path d="M150 230 L196 450 H104Z" fill={c[1]} /><circle cx="150" cy="232" r="15" fill={c[3]} />
  </>,
];

// Jogos fictícios da demonstração têm par fixo; os demais usam um valor derivado do appId.
const FIXED: Record<number, [number, number]> = {
  900001: [0, 0], 900002: [1, 1], 900003: [2, 2], 900004: [3, 3], 900005: [4, 4], 900006: [5, 5], 900007: [3, 6],
  900008: [6, 7], 900009: [7, 8], 900010: [8, 9], 900011: [9, 7], 900012: [1, 6], 900013: [2, 3], 900014: [7, 9],
};

function GeneratedCover({ appId, name, title = true }: { appId: number; name: string; title?: boolean }) {
  // Os appIds da Steam são múltiplos de 10: sem espalhar, todos cairiam no mesmo desenho.
  const h = Math.imul(appId, 2654435761) >>> 0;
  const [m, p] = FIXED[appId] ?? [(h >>> 8) % MOTIFS.length, (h >>> 20) % PALETTES.length];
  const c = PALETTES[p];
  return (
    <span className="@container absolute inset-0 block overflow-hidden" style={{ background: c[0] }}>
      <svg viewBox="0 0 300 450" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
        {MOTIFS[m](c)}
      </svg>
      {title && (
        <span className="display absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-[8cqw] pb-[8cqw] pt-[24cqw] text-[11.5cqw] leading-[1.05] text-white">
          {name}
        </span>
      )}
    </span>
  );
}

/** Tenta cada endereço em ordem; quando todos falham, src fica vazio. */
export function useFallback(urls: (string | null | undefined)[], onFail?: () => void) {
  const list = urls.filter((u): u is string => Boolean(u));
  // Guarda os endereços que falharam, não a posição: um endereço novo pode entrar na frente depois.
  const [failed, setFailed] = useState<string[]>([]);
  const [settled, setSettled] = useState("");
  const ref = useRef<HTMLImageElement>(null);
  const src = list.find((u) => !failed.includes(u));
  const skip = useCallback(() => {
    if (!src) return;
    setFailed((f) => [...f, src]);
    onFail?.();
  }, [src, setFailed, onFail]);
  const check = useCallback(
    (img: HTMLImageElement) => {
      if (!img.naturalWidth) return skip();
      // Decodifica antes de avisar: uma imagem 4K ainda crua apareceria de uma vez no meio da transição.
      const done = () => setSettled(src ?? "");
      void img.decode().then(done, done);
    },
    [skip, src, setSettled],
  );
  useEffect(() => {
    // A imagem pode ter carregado, ou falhado, antes da hidratação.
    if (ref.current?.complete) check(ref.current);
  }, [check]);
  return { src, ref, ready: !src || settled === src, onError: skip, onLoad: (e: React.SyntheticEvent<HTMLImageElement>) => check(e.currentTarget) };
}

export const cdn = (appId: number, file: string) => `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/${file}`;
export const isDemo = (appId: number) => appId in FIXED;

interface SceneGame {
  appId: number;
  headerUrl: string | null;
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

/** Imagem de tela cheia do jogo: a arte de divulgação em 4K e, na falta dela, a da biblioteca da Steam. `light`: a versão pequena dela. */
export function useScene(game: SceneGame, light = false) {
  // O endereço guardado parou de funcionar: enquanto tenta os outros, pergunta o de agora.
  const [broken, setBroken] = useState(false);
  const failed = useCallback(() => setBroken(true), []);
  const fresh = useFreshArt(game.appId, broken);
  const urls = isDemo(game.appId)
    ? []
    : [game.wideUrl, game.heroUrl, fresh?.hero, cdn(game.appId, "library_hero_2x.jpg"), cdn(game.appId, "library_hero.jpg"), game.headerUrl, fresh?.header, cdn(game.appId, "header.jpg")];
  const { src, ref, ready, onError, onLoad } = useFallback(urls, failed);
  const show = src ? scene(src) : null;
  const image = show && (
    <img
      key={src}
      ref={ref}
      sizes={light ? undefined : show.sizes}
      srcSet={light ? undefined : show.srcSet}
      src={light ? show.light : show.src}
      onError={onError}
      onLoad={onLoad}
      alt=""
      fetchPriority={light ? "low" : "high"}
      // A pequena abre em um instante: aparece já inteira, sem um quadro vazio antes.
      decoding={light ? "sync" : "auto"}
      className="scene"
    />
  );
  return { image, ready, soft: show?.soft };
}

interface CoverGame {
  appId: number;
  name: string;
  coverUrl: string | null;
  headerUrl: string | null;
}

/** A mesma capa com o dobro do tamanho: 600 px no lugar de 300. */
const twice = (url: string) => (/steamstatic\.com\/.+\/library_[^/]+\.jpg/.test(url) && !url.includes("_2x.") ? url.replace(/\.jpg/, "_2x.jpg") : url);

/** `large`: capa que aparece grande na tela e pede a imagem de 600 px. `eager`: carrega já, mesmo fora da vista. */
export function GameCover({ game, className, small, large, eager }: { game: CoverGame; className?: string; small?: boolean; large?: boolean; eager?: boolean }) {
  const demo = isDemo(game.appId);
  const [broken, setBroken] = useState(false);
  const failed = useCallback(() => setBroken(true), []);
  const fresh = useFreshArt(game.appId, broken);
  const known = demo ? [] : [game.coverUrl, cdn(game.appId, "library_600x900.jpg"), ...(fresh?.covers ?? [])].filter((u): u is string => Boolean(u));
  const { src: tall, ref: tallRef, onError: tallError, onLoad: tallLoad } = useFallback([...new Set(large ? known.flatMap((u) => [twice(u), u]) : known)], failed);
  // Só depois de saber que não existe capa em pé: a deitada, inteira, sobre ela mesma embaçada.
  const lost = !tall && !demo && fresh !== undefined;
  const { src: wide, ref: wideRef, onError: wideError, onLoad: wideLoad } = useFallback(lost ? [game.headerUrl, fresh?.header, cdn(game.appId, "header.jpg")] : []);
  const image = "absolute inset-0 size-full";
  return (
    <span className={cn("relative block aspect-2/3 overflow-hidden rounded-sm bg-raise", className)}>
      {tall ? (
        <img key={tall} ref={tallRef} src={tall} onError={tallError} onLoad={tallLoad} alt="" loading={eager ? "eager" : "lazy"} decoding="async" className={cn(image, "object-cover")} />
      ) : demo ? (
        <GeneratedCover appId={game.appId} name={game.name} title={!small} />
      ) : wide ? (
        <>
          <img src={wide} alt="" loading="lazy" className={cn(image, "scale-150 object-cover opacity-60 blur-xl")} />
          <img key={wide} ref={wideRef} src={wide} onError={wideError} onLoad={wideLoad} alt="" loading="lazy" className={cn(image, "object-contain")} />
        </>
      ) : (
        lost && <PlainCover name={game.name} small={small} />
      )}
    </span>
  );
}

/**
 * Capa deitada, 16:9, a mesma da loja. Sem ela, a faixa do topo da loja, cortada dos lados.
 * `scenic`: antes dela, a arte sem o logotipo, para quando o nome do jogo vai escrito por cima.
 * `named`: sem imagem nenhuma, escreve o nome do jogo.
 */
export function WideCover({ game, className, eager, scenic, named }: { game: { appId: number; name: string; headerUrl?: string | null; heroUrl?: string | null; wideUrl?: string | null }; className?: string; eager?: boolean; scenic?: boolean; named?: boolean }) {
  const demo = isDemo(game.appId);
  const [broken, setBroken] = useState(false);
  const failed = useCallback(() => setBroken(true), []);
  const fresh = useFreshArt(game.appId, broken);
  const art = scenic ? [game.wideUrl && scene(game.wideUrl).light, game.heroUrl, cdn(game.appId, "library_hero.jpg")] : [];
  const urls = demo ? [] : [...art, cdn(game.appId, "capsule_616x353.jpg"), fresh?.wide, game.headerUrl, fresh?.header, cdn(game.appId, "header.jpg")];
  const { src, ref, onError, onLoad } = useFallback([...new Set(urls)], failed);
  return (
    <span className={cn("relative block aspect-video overflow-hidden bg-bg", className)}>
      {src ? (
        <img key={src} ref={ref} src={src} onError={onError} onLoad={onLoad} alt="" loading={eager ? "eager" : "lazy"} decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : demo ? (
        <GeneratedCover appId={game.appId} name={game.name} title={false} />
      ) : (
        fresh !== undefined && (
          <span className="@container absolute inset-0 grid place-items-center bg-linear-to-br from-(--capa-a) to-(--capa-b) text-white [--color-ink:#fff]">
            {named ? (
              <span className="flex flex-col items-center gap-[4cqw] px-[8cqw] text-center">
                <Mark className="size-[13cqw]" />
                <span className="line-clamp-2 text-[5.5cqw] font-semibold leading-tight">{game.name}</span>
              </span>
            ) : (
              <Mark className="size-[max(0.75rem,15cqw)]" />
            )}
          </span>
        )
      )}
    </span>
  );
}

/** Fundo de tela cheia de um jogo sem arte: só as cores do app. Os desenhos são da demonstração. */
export function EmptyScene({ appId, name }: { appId: number; name: string }) {
  if (isDemo(appId)) return <GeneratedCover appId={appId} name={name} title={false} />;
  return <span className="absolute inset-0 block bg-[radial-gradient(80rem_50rem_at_70%_0%,color-mix(in_srgb,var(--color-blue)_38%,transparent),transparent_70%)]" />;
}

/** O jogo não tem imagem nenhuma na Steam: o nome, nas cores do app. */
function PlainCover({ name, small }: { name: string; small?: boolean }) {
  return (
    <span className="@container absolute inset-0 block bg-linear-to-br from-(--capa-a) to-(--capa-b) text-white [--color-ink:#fff]">
      <span className="flex size-full flex-col items-center justify-center gap-[7cqw] p-[9cqw] text-center">
        <Mark className={small ? "size-[46cqw]" : "size-[26cqw]"} />
        {!small && <span className="display line-clamp-4 text-[11cqw] leading-[1.1]">{name}</span>}
      </span>
    </span>
  );
}

/** Ícone oficial ou, na falta dele, um emblema simétrico derivado do nome interno. */
export function AchievementIcon({
  achievement: a,
  className,
}: {
  achievement: { apiName: string; iconUrl: string | null; iconGrayUrl?: string | null; unlocked?: boolean };
  className?: string;
}) {
  const locked = a.unlocked === false;
  const { src, ref, onError } = useFallback(locked ? [a.iconGrayUrl, a.iconUrl] : [a.iconUrl]);
  const box = cn("relative block size-12 shrink-0 overflow-hidden rounded-sm bg-raise", className);
  if (src) {
    return (
      <span className={box}>
        <img ref={ref} src={src} onError={onError} alt="" loading="lazy" className={cn("size-full", locked && src === a.iconUrl && "grayscale opacity-60")} />
      </span>
    );
  }
  let h = 2166136261;
  for (const ch of a.apiName + a.apiName.length) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return (
    <span className={cn(box, "border border-line")}>
      <svg viewBox="-1.5 -1.5 8 8" className="size-full" fill={locked ? "var(--color-edge)" : "var(--color-done-2)"} aria-hidden="true">
        {range(15).flatMap((i) => {
          if (!((h >> i) & 1)) return [];
          const x = i % 3;
          const y = Math.floor(i / 3);
          return x === 2
            ? [<rect key={i} x={2} y={y} width="1.02" height="1.02" />]
            : [<rect key={i} x={x} y={y} width="1.02" height="1.02" />, <rect key={`${i}b`} x={4 - x} y={y} width="1.02" height="1.02" />];
        })}
      </svg>
    </span>
  );
}
