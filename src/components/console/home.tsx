"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { hours, plural } from "@/lib/format";
import { gameHref } from "@/lib/links";
import { gameState, percent } from "@/lib/progress";
import type { Skin } from "@/lib/theme";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GameCover } from "../art";
import { stateText } from "../game-card";
import { Button } from "../ui/button";
import { Mark } from "../logo";
import { Medal } from "../medal";
import { Ring } from "../progress-bar";
import { offset, placeAt, slot, useCarousel } from "./carousel";
import { center } from "./scroll";
import { FadingArt } from "./fading-art";

export interface ConsoleItem {
  game: Game;
  /** Por que está aqui: "Quase lá", "Da sua lista"… */
  why: string;
}

const unread = (g: Game) => g.total === 0;
const remaining = (g: Game) => (unread(g) ? stateText(g) : gameState(g) === "completed" ? "Platinado" : `${g.total - g.unlocked === 1 ? "Falta" : "Faltam"} ${g.total - g.unlocked}`);

export function ConsoleHome({ skin, items }: { skin: Skin; items: ConsoleItem[] }) {
  // A escolha é o jogo, não a posição: a fila pode mudar enquanto as conquistas chegam.
  const [chosen, setChosen] = useState<number | null>(null);
  const at = Math.max(0, items.findIndex((i) => i.game.appId === chosen));
  const box = useRef<HTMLDivElement>(null);
  const go = (i: number) => box.current?.querySelector<HTMLElement>(`[data-i="${(i + items.length) % items.length}"]`)?.focus({ preventScroll: true });
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("[data-i]")?.focus({ preventScroll: true });
  }, []);
  // Roda do mouse passa os jogos, um por vez.
  const turned = useRef(0);
  const wheel = (e: React.WheelEvent) => {
    const force = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(force) < 8 || e.timeStamp - turned.current < 140) return;
    turned.current = e.timeStamp;
    go(at + Math.sign(force));
  };
  const games = useMemo(() => items.map((i) => i.game), [items]);
  const view = { items, games, at, go, select: (i: number) => setChosen(items[i].game.appId), current: items[at] };
  if (skin === "esmeralda") {
    return (
      <div ref={box} data-first className="hidden lg:block">
        <Emerald {...view} />
      </div>
    );
  }
  return (
    <div ref={box} data-first data-fixed onWheel={skin === "fliperama" || skin === "vapor" ? undefined : wheel} className="hidden h-dvh overflow-hidden lg:block">
      {skin === "vidro" ? <Stage {...view} /> : skin === "locadora" ? <Rental {...view} /> : skin === "estacao" ? <Station {...view} /> : skin === "vapor" ? <Boiler {...view} /> : <Cabinet {...view} />}
    </div>
  );
}

interface View {
  items: ConsoleItem[];
  games: Game[];
  at: number;
  select: (i: number) => void;
  /** Leva o foco a esta posição, dando a volta nas pontas */
  go: (i: number) => void;
  current: ConsoleItem;
}

/** Apertar o mouse já daria o foco, e o foco escolhe: sem isto, soltar o botão abriria o jogo no meio da animação. */
const hold = (e: React.MouseEvent) => e.preventDefault();
/** Primeiro clique escolhe, o segundo abre. */
const pick = (chosen: boolean) => (e: React.MouseEvent<HTMLElement>) => {
  if (chosen) return;
  e.preventDefault();
  e.currentTarget.focus();
};
const action = (g: Game) => (unread(g) || gameState(g) === "completed" ? "Ver conquistas" : "Ver o que falta");
const spoken = (g: Game) => (unread(g) ? `${g.name}, ${remaining(g).toLowerCase()}` : `${g.name}, ${percent(g.unlocked, g.total)}%, ${remaining(g).toLowerCase()}`);

/**
 * Nas pontas da tela, na altura das capas: só a seta, sem fundo. Um contorno macio da cor do app a separa de qualquer capa.
 * A área de clique é bem maior que o desenho. Com o controle em uso, some (globals.css).
 */
function Side({ to, onClick }: { to: "left" | "right"; onClick: () => void }) {
  const arrow = to === "left" ? "M10 3 3 15l7 12" : "M3 3l7 12-7 12";
  return (
    <button
      type="button"
      // O teclado e o controle já andam pelas setas: aqui o foco continua na capa.
      tabIndex={-1}
      data-lado={to}
      aria-label={to === "left" ? "Jogo anterior" : "Próximo jogo"}
      onMouseDown={hold}
      onClick={onClick}
      className={cn("group/lado absolute top-1/2 z-[60] grid h-[22dvh] w-28 -translate-y-1/2 place-items-center text-ink", to === "left" ? "left-0" : "right-0")}
    >
      <svg
        viewBox="0 0 13 30"
        className={cn(
          "h-10 opacity-70 transition-[opacity,translate,scale] duration-200 ease-out group-hover/lado:opacity-100 group-active/lado:scale-90 min-[1800px]:h-12",
          to === "left" ? "group-hover/lado:-translate-x-1" : "group-hover/lado:translate-x-1",
        )}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        overflow="visible"
        aria-hidden="true"
      >
        <path d={arrow} className="stroke-bg" strokeWidth="9" opacity="0.14" />
        <path d={arrow} className="stroke-bg" strokeWidth="5.5" opacity="0.3" />
        <path d={arrow} stroke="currentColor" strokeWidth="2.25" />
      </svg>
    </button>
  );
}

/** Principal: a capa escolhida de frente, as vizinhas viradas para ela, e só o essencial escrito. */
function Stage({ items, games, at, select, go, current: { game } }: View) {
  const p = percent(game.unlocked, game.total);
  const { row, arrived } = useCarousel(items.map((i) => i.game.appId), at);
  const click = (i: number) => (e: React.MouseEvent<HTMLElement>) => {
    // Enter e o botão do controle não têm posição na tela: abrem o jogo escolhido.
    if (e.detail === 0 && i === at) return;
    const box = row.current!.getBoundingClientRect();
    const from = e.clientX - (box.left + box.width / 2);
    const spot = placeAt(from / e.currentTarget.offsetWidth);
    if (arrived()) {
      if (i === at && spot === 0) return;
      e.preventDefault();
      return i === at ? go(at + spot) : e.currentTarget.focus({ preventScroll: true });
    }
    // Com a fila andando, a capa debaixo do cursor é só uma que está passando: abrir ou escolher essa cortaria o giro.
    // Vale o lugar clicado. Clicar cinco vezes à direita anda cinco jogos.
    e.preventDefault();
    if (spot) go(at + spot);
  };
  return (
    <section data-stage className="relative isolate flex h-full flex-col items-center" aria-label="Seus jogos">
      <FadingArt game={game} games={games} className="stage-art" />
      <div className="relative -mb-[7dvh] mt-[7dvh] h-[56dvh] w-full">
        {/* A sombra é uma só, parada no centro: redesenhar uma por capa a cada quadro pesa. */}
        <span className="absolute left-1/2 top-[6dvh] aspect-2/3 h-[44dvh] -translate-x-1/2 rounded-lg shadow-[0_36px_70px_-24px_var(--drop,#000)]" aria-hidden="true" />
        <ul ref={row} className="stage-row relative size-full py-[6dvh] [perspective:1400px]">
          {items.map(({ game: g }, i) => {
            // Este estilo é só o da primeira pintura. Depois dela quem posiciona é o useCarousel.
            const { shade, ...place } = slot(offset(i, 0, items.length), items.length);
            return (
            <li key={g.appId} className="absolute left-1/2 h-[44dvh] will-change-[transform,opacity]" style={{ aspectRatio: "2 / 3", ...place, visibility: place.opacity ? "visible" : "hidden" }}>
              <Link
                data-i={i}
                data-on={i === at || undefined}
                href={gameHref(g.appId)}
                draggable={false}
                onMouseDown={hold}
                onFocus={() => select(i)}
                onClick={click(i)}
                data-jogo="palco"
                aria-label={i === at ? `${spoken(g)}. ${action(g)}` : spoken(g)}
                className="group/capa relative block h-full rounded-lg"
              >
                <span className="salta h-full">
                  <span className={cn("block h-full rounded-lg", !unread(g) && g.total > 0 && g.unlocked === g.total && "shine")}>
                    <GameCover game={g} large eager className="h-full rounded-lg" />
                  </span>
                </span>
                {i === at && (
                  <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-linear-to-t from-black/85 to-transparent pb-4 pt-16 text-center text-sm font-semibold text-white opacity-0 transition-opacity duration-200 group-hover/capa:opacity-100" aria-hidden="true">
                    {action(g)}
                  </span>
                )}
                <span data-shade className="absolute inset-0 rounded-lg bg-black will-change-[opacity]" style={{ opacity: shade }} aria-hidden="true" />
              </Link>
            </li>
            );
          })}
        </ul>
        {items.length > 1 && (
          <>
            <Side to="left" onClick={() => go(at - 1)} />
            <Side to="right" onClick={() => go(at + 1)} />
          </>
        )}
      </div>
      <div className="relative mt-[3.2dvh] flex w-full flex-col items-center px-10 text-center" aria-live="polite">
        {/* Nome comprido diminui para caber em uma linha. */}
        <h1 className="brutal w-full truncate text-title" style={{ fontSize: `clamp(1.75rem, min(8.4dvh, ${Math.round(1420 / Math.max(12, game.name.length)) / 10}vw), 6.75rem)` }}>
          {game.name}
        </h1>
        <div className="mt-[1.8dvh] flex items-center gap-4 text-lg">
          {!unread(game) && (
            <>
              <span className="nums flex items-center gap-1.5 font-semibold">
                <Medal className="size-[1.2em] text-blue-ink" />
                {p}%
              </span>
              <span className="h-1.5 w-56 overflow-hidden rounded-full bg-ink/20">
                <span className={cn("block h-full rounded-full transition-transform duration-300", p === 100 ? "plate" : "bg-ink")} style={{ transform: `translateX(${p - 100}%)` }} />
              </span>
            </>
          )}
          <span className="nums text-ink-2">{remaining(game)}</span>
        </div>
      </div>
    </section>
  );
}

/** Tom da lombada: sempre o mesmo para o mesmo jogo. */
const hue = (appId: number) => (appId * 47) % 360;

/**
 * Locadora: as caixas ficam de lombada na prateleira. A escolhida sai da fila e vira de frente,
 * com a ficha de empréstimo ao lado e a placa do corredor acesa em cima.
 */
function Rental({ items, games, at, select, current: { game, why } }: View) {
  const p = percent(game.unlocked, game.total);
  const done = p === 100;
  return (
    <section className="relative h-full overflow-hidden" aria-label="Seus jogos">
      <FadingArt game={game} games={games} sharp={false} className="opacity-25 blur-2xl saturate-125 [mask-image:linear-gradient(#000,transparent_72%)]" />
      <p key={why} className="neon brutal absolute left-10 top-[max(16dvh,calc(7rem+var(--top)))] text-[clamp(2.5rem,7.5dvh,5rem)]">
        {why}
      </p>
      {/* A prateleira começa encostada na esquerda e só anda quando a caixa escolhida passa do meio da tela. */}
      <div
        className="absolute inset-x-0 bottom-[15dvh] top-(--teto) [--box:calc((85dvh-var(--teto))*0.6667)] [--gap:18.5rem] [--teto:max(30dvh,calc(12.75rem+var(--top)))]"
        style={
          {
            // As lombadas engordam até a prateleira ocupar a tela, com um limite para continuarem parecendo caixas.
            "--spine": `clamp(3.25rem, (100vw - 5rem - var(--box) - var(--gap)) / ${Math.max(1, items.length - 1)}, 5.5rem)`,
            // Na ponta direita a prateleira para, em vez de deixar um vazio depois da última caixa.
            "--x": `min(2.5rem, max(50vw - var(--box) / 2 - ${at} * var(--spine), 100vw - 2.5rem - var(--box) - var(--gap) - ${items.length - 1} * var(--spine)))`,
          } as React.CSSProperties
        }
      >
        <ul className="absolute inset-y-0 left-0 flex items-end [transition:transform_420ms_var(--ease-out)]" style={{ transform: "translateX(var(--x))" }}>
          {items.map(({ game: g }, i) => {
            const on = i === at;
            return (
              <li key={g.appId} className={cn("relative h-full shrink-0 [transition:width_420ms_var(--ease-out),translate_420ms_var(--ease-out),padding_420ms_var(--ease-out),margin_420ms_var(--ease-out)]", on ? "z-10 mr-(--gap) w-(--box) -translate-y-[1.5dvh]" : "w-(--spine) pt-[5dvh]")}>
                <Link
                  data-i={i}
                  data-on={i === at || undefined}
                  href={gameHref(g.appId)}
                  onFocus={() => select(i)}
                  onMouseDown={hold}
                  onClick={pick(on)}
                  aria-label={spoken(g)}
                  className={cn("relative block h-full overflow-hidden", on ? cn("box rounded-sm", done && "shine") : "spine mx-px rounded-[2px] hover:brightness-125")}
                  style={on ? undefined : ({ "--hue": hue(g.appId) } as React.CSSProperties)}
                >
                  {on ? (
                    <GameCover game={g} large className="fade-in h-full w-full rounded-sm" />
                  ) : (
                    <>
                      <span className="absolute inset-x-0 top-3 text-center">
                        <Mark className="mx-auto size-5 opacity-80" complete={gameState(g) === "completed"} />
                      </span>
                      <span className="spine-title absolute inset-x-0 bottom-14 top-12">{g.name}</span>
                      <span className="nums absolute inset-x-1 bottom-2.5 flex items-center justify-center gap-0.5 rounded-[2px] bg-[#f3e6c8] py-0.5 text-xs font-bold text-[#2a1212]">
                        {unread(g) ? (
                          "…"
                        ) : (
                          `${percent(g.unlocked, g.total)}%`
                        )}
                      </span>
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        {/* A ficha fica no vão que a caixa deixou, sem cobrir o nome de nenhuma vizinha. */}
        <div
          key={game.appId}
          className="ticket slip-in absolute bottom-[7dvh] z-20 w-60 px-5 pb-5 pt-4"
          style={{ left: `calc(var(--x) + ${at} * var(--spine) + var(--box) + 1.75rem)` }}
          aria-live="polite"
        >
          <h1 className="text-lg font-bold leading-tight">{game.name}</h1>
          <dl className="nums mt-3 text-sm">
            {!unread(game) && (
              <div className="flex justify-between border-t border-dashed border-[#2a1212]/40 py-1.5">
                <dt>Conquistas</dt>
                <dd className="font-bold">
                  {game.unlocked} de {game.total}
                </dd>
              </div>
            )}
            {game.playtimeMinutes > 0 && (
              <div className="flex justify-between border-t border-dashed border-[#2a1212]/40 py-1.5">
                <dt>Tempo</dt>
                <dd className="font-bold">{hours(game.playtimeMinutes)}</dd>
              </div>
            )}
          </dl>
          <p className="stamp brutal mt-2 text-2xl">{done ? "Platinado" : remaining(game)}</p>
        </div>
      </div>
      <div className="wood absolute inset-x-0 bottom-0 h-[15dvh]" aria-hidden="true" />
    </section>
  );
}

/** Esmeralda: só as capas, em grade, com a barra fina de progresso na base. O nome e a porcentagem aparecem na que tem o mouse ou o controle em cima, junto com o neon. */
function Emerald({ items, at, select }: View) {
  return (
    <section aria-label="Seus jogos" className="px-10 pb-20 pt-[calc(6.5rem+var(--top))]">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-5 2xl:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]">
        {items.map(({ game: g }, i) => {
          const p = percent(g.unlocked, g.total);
          return (
            <li key={g.appId} className="group">
              <Link data-i={i} data-on={i === at || undefined} href={gameHref(g.appId)} onFocus={() => select(i)} aria-label={spoken(g)} data-jogo="neon" className={cn("neon-card relative block overflow-hidden rounded-md", p === 100 && "shine")}>
                <GameCover game={g} className="w-full rounded-md" />
                <span className="caption absolute inset-x-0 bottom-0 block px-3 pb-4 pt-14">
                  <span className="flex items-end justify-between gap-3">
                    <span className="line-clamp-2 text-sm font-semibold leading-tight">{g.name}</span>
                    {!unread(g) && (
                      <span className="nums flex shrink-0 items-center gap-1 text-lg font-semibold leading-none">
                        <Medal className="size-[1em] text-blue-ink" />
                        {p}%
                      </span>
                    )}
                  </span>
                </span>
                <span className="absolute inset-x-0 bottom-0 h-1 bg-black/50">
                  <span className={cn("block h-full", p === 100 ? "plate" : "bg-blue")} style={{ width: `${p}%` }} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const LIGHTS = 24;

/** Fliperama: a lista de jogos fica de um lado, e o escolhido toma o resto da tela em um corte diagonal. */
function Cabinet({ items, games, at, select, current: { game, why } }: View) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const row = list.current?.children[at];
    if (row) center(row as HTMLElement);
  }, [at]);
  const p = percent(game.unlocked, game.total);
  const lit = Math.floor((p / 100) * LIGHTS);
  return (
    <section className="relative grid h-full grid-cols-[minmax(20rem,30rem)_1fr] pt-[calc(4rem+var(--top))]" aria-label="Seus jogos">
      <div className="absolute inset-y-0 right-0 top-[calc(4rem+var(--top))] left-[24rem] [clip-path:polygon(9rem_0,100%_0,100%_100%,0_100%)]">
        <FadingArt game={game} games={games} />
        <span className="absolute inset-0 bg-linear-to-t from-bg via-bg/55 via-45% to-bg/5" />
      </div>
      <ul ref={list} className="scroll-hide relative overflow-y-auto py-[36dvh] pl-8 [mask-image:linear-gradient(#0000,#000_22%,#000_78%,#0000)]">
        {items.map(({ game: g }, i) => (
          <li key={g.appId}>
            <Link
              data-i={i}
              data-on={i === at || undefined}
              href={gameHref(g.appId)}
              onMouseDown={hold}
              onFocus={() => select(i)}
              onClick={pick(i === at)}
              className={cn("display flex -skew-x-12 items-center justify-between gap-4 pl-6 pr-5 transition-[padding,font-size] duration-150", i === at ? "bg-cta py-4 text-2xl text-on-cta" : "py-2.5 text-lg text-ink-2 hover:text-ink")}
            >
              <span className="line-clamp-1 skew-x-12">{g.name}</span>
              {!unread(g) && (
                <span className="nums flex skew-x-12 items-center gap-1.5 text-base">
                  <Medal className="size-[1.15em]" />
                  {percent(g.unlocked, g.total)}%
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <div className="relative flex flex-col justify-end pb-16 pl-24 pr-12" aria-live="polite">
        <p className="text-lg text-blue-ink">{why}</p>
        <h1 className="display mt-1 line-clamp-2 text-6xl">{game.name}</h1>
        <div className="mt-6 flex items-end gap-6">
          {!unread(game) && (
            <span className="display nums flex items-center gap-3 text-6xl leading-none">
              <Medal className="size-[0.8em] text-blue-ink" />
              {p}%
            </span>
          )}
          <span className="pb-1">
            <span className="block text-lg">{remaining(game)}</span>
            {game.playtimeMinutes > 0 && <span className="nums block text-ink-2">{hours(game.playtimeMinutes)}</span>}
          </span>
        </div>
        {/* Cada luz acesa vale cerca de 4% do jogo. */}
        <div className="mt-6 flex max-w-2xl -skew-x-12 gap-1" aria-hidden="true">
          {Array.from({ length: LIGHTS }, (_, i) => (
            <span key={i} className={cn("h-5 flex-1", i < lit ? (p === 100 ? "plate" : "bg-blue") : "bg-raise")} />
          ))}
        </div>
        <div className="mt-7 flex items-center gap-5">
          <Button asChild variant="primary" size="lg">
            <Link href={gameHref(game.appId)}>{action(game)}</Link>
          </Button>
          {!unread(game) && <span className="nums text-ink-2">{plural(game.total, "conquista", "conquistas")} no total</span>}
        </div>
      </div>
    </section>
  );
}

/** Estação: os jogos são paradas de uma linha, no pé da tela. Na parada atual, a capa abre a ficha ao lado, e as outras abrem espaço. */
function Station({ items, games, at, select, current: { game, why } }: View) {
  const n = items.length;
  const done = !unread(game) && game.total > 0 && game.unlocked === game.total;
  return (
    <section className="relative flex h-full flex-col justify-end overflow-hidden" aria-label="Seus jogos">
      <FadingArt game={game} games={games} />
      <span className="absolute inset-0 bg-linear-to-t from-bg from-8% via-bg/70 via-46% to-transparent to-82%" aria-hidden="true" />
      <span className="absolute inset-0 bg-linear-to-r from-bg/70 to-transparent to-58%" aria-hidden="true" />
      <div className="relative px-16" aria-live="polite">
        <p className="text-lg text-blue-ink">{why}</p>
        <h1 className="display mt-1 line-clamp-2 max-w-[22ch] text-[clamp(2.125rem,7.4dvh,4.75rem)] leading-[1.04] text-title">{game.name}</h1>
      </div>
      <div className="relative mt-[4.5dvh] h-[calc(25dvh+13dvh)] shrink-0">
        {/* A linha: acesa até a parada atual. */}
        <span className="absolute inset-x-0 top-[0.4375rem] h-0.5 bg-ink/22" aria-hidden="true" />
        <ul
          className="trilho relative"
          style={
            {
              // Perto do fim da linha a fila encosta na direita, em vez de deixar um vazio depois da última parada.
              "--sobra": `min(${at} * var(--passo), max(0px, 100vw - var(--borda) * 2 - ${n - at - 1} * var(--passo) - var(--capa) - var(--ficha)))`,
            } as React.CSSProperties
          }
        >
          {items.map(({ game: g }, i) => {
            const on = i === at;
            const all = !unread(g) && g.total > 0 && g.unlocked === g.total;
            return (
              <li key={g.appId} style={{ "--x": `calc(${i - at} * var(--passo) + var(--sobra)${i > at ? " + var(--ficha)" : ""})` } as React.CSSProperties}>
                <span className={cn("parada mx-auto block size-4 rounded-full border-2 border-bg", on ? "scale-125 bg-blue" : i < at ? "bg-ink-2" : "bg-ink-3")} aria-hidden="true" />
                <Link
                  data-i={i}
                  data-on={on || undefined}
                  href={gameHref(g.appId)}
                  draggable={false}
                  onFocus={() => select(i)}
                  onMouseDown={hold}
                  onClick={pick(on)}
                  aria-label={on ? `${spoken(g)}. ${action(g)}` : spoken(g)}
                  className={cn("mt-[2dvh] block h-(--alto) overflow-hidden rounded-md transition-opacity duration-300", all && "shine", !on && "opacity-75 hover:opacity-100")}
                >
                  <GameCover game={g} large={on} className="h-full w-full rounded-md" />
                </Link>
                {on && (
                  <div key={g.appId} className="ficha absolute left-full top-[calc(1rem+2dvh)] flex h-(--alto) w-(--ficha) flex-col justify-center pl-7 pr-5">
                    {unread(g) ? (
                      <p className="text-lg text-ink-2">{remaining(g)}</p>
                    ) : (
                      <>
                        <span className="flex items-center gap-5">
                          <Ring unlocked={g.unlocked} total={g.total} size={92} />
                          <span>
                            <span className="block text-lg font-semibold">{done ? "Platinado" : remaining(g)}</span>
                            <span className="nums block text-ink-2">
                              {g.unlocked} de {g.total}
                            </span>
                            {g.playtimeMinutes > 0 && <span className="nums block text-ink-2">{hours(g.playtimeMinutes)}</span>}
                          </span>
                        </span>
                        <Button asChild variant="primary" className="mt-5 self-start">
                          <Link href={gameHref(g.appId)} tabIndex={-1}>
                            {action(g)}
                          </Link>
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

const TICKS = 21;
/** Do 0% ao 100%, o ponteiro anda 240 graus. */
const turn = (p: number) => -120 + p * 2.4;

/** O progresso como pressão: enche até a platina. */
function Pressure({ p }: { p: number }) {
  return (
    <svg viewBox="0 0 200 168" className="h-[clamp(9rem,21dvh,13rem)] shrink-0" aria-hidden="true">
      <circle cx="100" cy="100" r="94" className="fill-bg/70 stroke-edge" strokeWidth="2" />
      {Array.from({ length: TICKS }, (_, i) => {
        const at = (i / (TICKS - 1)) * 100;
        const big = i % 5 === 0;
        return <line key={i} x1="100" x2="100" y1="14" y2={big ? 30 : 23} strokeWidth={big ? 4 : 2.5} strokeLinecap="round" className={at <= p ? "stroke-blue" : "stroke-ink/30"} transform={`rotate(${turn(at)} 100 100)`} />;
      })}
      <g className="ponteiro" style={{ transform: `rotate(${turn(p)}deg)` }}>
        <path d="M100 38 104 100h-8z" className="fill-blue-ink" />
      </g>
      <circle cx="100" cy="100" r="8" className="fill-blue-ink" />
      <text x="100" y="146" textAnchor="middle" className="nums fill-ink" fontSize="30" fontWeight="700">
        {p}%
      </text>
    </svg>
  );
}

/** Vapor: a biblioteca inteira em uma lista na lateral, e o jogo escolhido no resto da tela, com um manômetro no lugar da barra. */
function Boiler({ items, games, at, select, current: { game, why } }: View) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const row = list.current?.children[at];
    if (row) center(row as HTMLElement);
  }, [at]);
  const p = percent(game.unlocked, game.total);
  const facts = [
    ["Conquistas", unread(game) ? null : `${game.unlocked} de ${game.total}`],
    ["Situação", remaining(game)],
    ["Tempo de jogo", game.playtimeMinutes > 0 ? hours(game.playtimeMinutes) : null],
  ].filter((f): f is [string, string] => f[1] !== null);
  return (
    <section className="grid h-full grid-cols-[22rem_minmax(0,1fr)] pt-[calc(4rem+var(--top))]" aria-label="Seus jogos">
      <ul ref={list} className="scroll-hide relative overflow-y-auto border-r border-line bg-black/20 px-3 py-4">
        {items.map(({ game: g }, i) => {
          const on = i === at;
          return (
            <li key={g.appId}>
              <Link
                data-i={i}
                data-on={on || undefined}
                href={gameHref(g.appId)}
                onFocus={() => select(i)}
                onMouseDown={hold}
                onClick={pick(on)}
                aria-label={spoken(g)}
                className={cn("relative flex h-14 items-center gap-3 overflow-hidden rounded-md pl-4 pr-3 outline-none", on ? "bg-raise" : "text-ink-2 hover:bg-panel hover:text-ink")}
              >
                <span className={cn("absolute inset-y-2.5 left-0 w-1 rounded-full bg-blue transition-transform duration-200", !on && "scale-y-0")} aria-hidden="true" />
                <span className="h-11 w-[1.8rem] shrink-0 overflow-hidden rounded-[3px]">
                  <GameCover game={g} small className="size-full" />
                </span>
                <span className={cn("min-w-0 flex-1 truncate text-[0.9375rem]", on && "font-semibold")}>{g.name}</span>
                {!unread(g) && <span className={cn("nums shrink-0 text-sm", g.unlocked === g.total ? "font-semibold text-done" : on ? "text-ink" : "text-ink-3")}>{percent(g.unlocked, g.total)}%</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="relative flex flex-col justify-end overflow-hidden px-12 pb-20">
        <FadingArt game={game} games={games} />
        <span className="absolute inset-0 bg-linear-to-t from-bg from-10% via-bg/62 via-46% to-transparent to-84%" aria-hidden="true" />
        <span className="nevoa absolute inset-0 overflow-hidden" aria-hidden="true" />
        <div className="relative" aria-live="polite">
          <p className="text-blue-ink">{why}</p>
          <h1 className="display mt-1 line-clamp-2 max-w-[24ch] text-[clamp(2.125rem,6.6dvh,4rem)] leading-[1.06] text-title">{game.name}</h1>
          <div className="mt-[3dvh] flex items-end gap-10">
            {!unread(game) && <Pressure p={p} />}
            <div className="pb-1">
              <dl className="grid gap-2">
                {facts.map(([label, value]) => (
                  <div key={label} className="flex gap-4">
                    <dt className="w-32 text-ink-2">{label}</dt>
                    <dd className="nums font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <Button asChild variant="primary" size="lg" className="mt-6">
                <Link href={gameHref(game.appId)}>{action(game)}</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
