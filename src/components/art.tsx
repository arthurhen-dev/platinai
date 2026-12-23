"use client";
/* eslint-disable @next/next/no-img-element -- capas vêm da CDN da Steam, com troca automática quando falham */

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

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

export function GeneratedCover({ appId, name, title = true }: { appId: number; name: string; title?: boolean }) {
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

/** Tenta cada endereço em ordem; quando todos falham, mostra a alternativa. Com minWidth, a primeira também é trocada se for pequena demais para a tela. */
export function useFallback(urls: (string | null | undefined)[], minWidth = 0) {
  const list = urls.filter((u): u is string => Boolean(u));
  // Guarda os endereços que falharam, não a posição: um endereço novo pode entrar na frente depois.
  const [failed, setFailed] = useState<string[]>([]);
  const [settled, setSettled] = useState("");
  const ref = useRef<HTMLImageElement>(null);
  const src = list.find((u) => !failed.includes(u));
  const least = src === list[0] ? Math.max(1, minWidth) : 1;
  const skip = useCallback(() => src && setFailed((f) => [...f, src]), [src, setFailed]);
  const check = useCallback(
    (img: HTMLImageElement) => {
      if (img.naturalWidth < least) return skip();
      // Decodifica antes de avisar: uma imagem 4K ainda crua apareceria de uma vez no meio da transição.
      const done = () => setSettled(src ?? "");
      void img.decode().then(done, done);
    },
    [least, skip, src, setSettled],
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

/** Versão de 1920 px das imagens 16:9 da loja; o endereço sem medida é o original, que chega a 4K. */
const medium = (url: string) => url.replace(/(\/ss_[0-9a-f]+)\.jpg/, "$1.1920x1080.jpg");

/** O endereço que a tela atual vai usar, para adiantar o carregamento. */
export function sceneUrl(game: SceneGame) {
  const url = isDemo(game.appId) ? null : game.wideUrl || game.heroUrl;
  return url ? (typeof window !== "undefined" && innerWidth > 1920 ? url : medium(url)) : "";
}

/** Imagem de tela cheia do jogo: a 16:9 da loja, que encaixa no monitor, e a faixa da biblioteca como reserva. */
export function useScene(game: SceneGame) {
  const hero = [game.heroUrl, cdn(game.appId, "library_hero_2x.jpg"), cdn(game.appId, "library_hero.jpg"), game.headerUrl, cdn(game.appId, "header.jpg")];
  const { src, ref, ready, onError, onLoad } = useFallback(isDemo(game.appId) ? [] : game.wideUrl ? [game.wideUrl, ...hero] : hero, game.wideUrl ? 1600 : 0);
  const image = src && (
    <picture key={src}>
      {medium(src) !== src && <source media="(min-width: 1921px)" srcSet={src} />}
      <img ref={ref} src={medium(src)} onError={onError} onLoad={onLoad} alt="" fetchPriority="high" className="scene" />
    </picture>
  );
  return { image, ready, soft: src && medium(src).replace("library_hero_2x.", "library_hero.") };
}

interface CoverGame {
  appId: number;
  name: string;
  coverUrl: string | null;
  headerUrl: string | null;
}

export function GameCover({ game, className, small }: { game: CoverGame; className?: string; small?: boolean }) {
  const urls = isDemo(game.appId)
    ? []
    : [game.coverUrl, cdn(game.appId, "library_600x900.jpg"), game.headerUrl, cdn(game.appId, "header.jpg")];
  const { src, ref, onError } = useFallback(urls);
  return (
    <span className={cn("relative block aspect-2/3 overflow-hidden rounded-sm bg-raise", className)}>
      {src ? (
        <img ref={ref} src={src} onError={onError} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : (
        <GeneratedCover appId={game.appId} name={game.name} title={!small} />
      )}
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
