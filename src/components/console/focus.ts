import type { Direction } from "@/lib/controle";
import { center, heading, slideTo } from "./scroll";

const TARGETS = 'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea, summary, [tabindex="0"]';
/** Barra de abas, topo e rodapé: ficam parados na tela enquanto a página rola. */
const BARS = "header[data-fixed], nav[data-fixed], footer[data-fixed], aside[data-fixed]";
/** Menu lateral do tema Vapor: anda para cima e para baixo, e o conteúdo fica à direita. */
const SIDE = "aside[data-fixed]";
/** Altura do topo, em pontos: o que está atrás dele não conta como visível. */
const TOP = 92;
/** O próximo item precisa estar a menos disto, em alturas de tela. Mais longe, a página rola um pouco e a pessoa lê o que há no meio. */
const REACH = 0.6;
const STEP = 0.5;

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Os lugares possíveis naquela direção, do melhor para o pior, com a distância até cada um. */
export function rank<T>(a: Box, items: { el: T; box: Box }[], direction: Direction): { el: T; ahead: number }[] {
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "right" || direction === "down" ? 1 : -1;
  const size = (b: Box) => (horizontal ? b.right - b.left : b.bottom - b.top);
  return items
    .flatMap(({ el, box: b }) => {
      // Distância entre as bordas na direção pedida e desvio para os lados.
      const ahead = horizontal ? (sign > 0 ? b.left - a.right : a.left - b.right) : sign > 0 ? b.top - a.bottom : a.top - b.bottom;
      const middle = horizontal ? (b.left + b.right - a.left - a.right) / 2 : (b.top + b.bottom - a.top - a.bottom) / 2;
      if (middle * sign <= 2 || ahead < -Math.min(size(a), size(b)) * 0.6) return [];
      const overlap = horizontal ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : Math.min(a.right, b.right) - Math.max(a.left, b.left);
      // Para os lados, quem está em outra linha quase não conta. Para baixo e para cima, a linha mais próxima ganha:
      // o botão de uma linha pode ficar na ponta direita, e não dá para pular essa linha.
      const aside = overlap > 0 ? 0 : horizontal ? 400 - overlap * 2.5 : 40 - overlap * 0.35;
      return [{ el, ahead, score: Math.max(0, ahead) + aside }];
    })
    .sort((x, y) => x.score - y.score);
}

/** Linha mais alta que ainda conta como uma linha de um botão só. */
const ROW = 110;
/**
 * A parte da tela que o elemento representa.
 * Opção de tema ou de controle é um campo escondido: vale o cartão em volta. Link que ocupa a linha toda: a altura dela.
 * Chave ou lista sozinha em uma linha: a linha inteira, para não ser pulada por estar na ponta direita.
 */
function area(el: HTMLElement): Box {
  if (el instanceof HTMLInputElement && el.classList.contains("sr-only")) return (el.closest("label") ?? el).getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (el.dataset.estica !== undefined) {
    const { top, bottom } = (el.closest("[data-linha]") ?? el).getBoundingClientRect();
    return { left: r.left, right: r.right, top, bottom };
  }
  if (el.role !== "switch" && !(el instanceof HTMLSelectElement)) return r;
  let row: Box = r;
  for (let up = el.parentElement; up && up.offsetHeight <= ROW && up.querySelectorAll(TARGETS).length === 1; up = up.parentElement) row = up.getBoundingClientRect();
  return row;
}
const reachable = (el: HTMLElement) => {
  // checkVisibility também recusa o que está dentro de uma etapa fechada do roteiro: tem tamanho, mas não aceita foco.
  if (el.tabIndex < 0 || el.closest("[inert], [aria-hidden='true']") || !el.checkVisibility({ visibilityProperty: true })) return false;
  const r = area(el);
  return r.right - r.left > 1 && r.bottom - r.top > 1;
};
const onScreen = (el: HTMLElement) => {
  const r = area(el);
  return r.bottom > (el.closest("[data-fixed], [role='dialog']") ? 0 : TOP) && r.top < innerHeight - 8;
};
export const shown = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find(reachable);

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"][data-state="open"]');
const targets = () => [...(dialog() ?? document).querySelectorAll<HTMLElement>(TARGETS)].filter(reachable);

/**
 * O jogo escolhido se ilumina com a própria capa (globals.css, "Jogo escolhido com o controle").
 * Aqui só vão a imagem dela e o lado de onde a pessoa veio, que é para onde o cartão inclina ao chegar.
 */
function light(el: HTMLElement, direction?: Direction) {
  const card = el.closest<HTMLElement>("[data-jogo]");
  if (!card) return;
  const picture = card.querySelector("img");
  // Ao crescer, a capa é redesenhada em outro tamanho. Sem isto ela some por um quadro enquanto a imagem é reaberta.
  if (picture) picture.decoding = "sync";
  const image = picture?.currentSrc;
  if (image) card.style.setProperty("--capa", `url("${encodeURI(decodeURI(image))}")`);
  card.style.setProperty("--lean-x", direction === "up" ? "1" : direction === "down" ? "-1" : "0");
  card.style.setProperty("--lean-y", direction === "left" ? "-1" : direction === "right" ? "1" : "0");
  card.dataset.luz = "";
}
/** Depois que a luz apagou, o cartão volta a não custar nada. */
export function unlight(el: Element) {
  const card = el.closest<HTMLElement>("[data-luz]");
  if (card) setTimeout(() => !card.contains(document.activeElement) && delete card.dataset.luz, 400);
}

/** Folga em volta de texto solto, em pontos: sem ela a luz encostaria nas letras. */
const ROOM = { x: 10, y: 4 };
/**
 * Prepara o que recebeu o foco para crescer e irradiar luz (globals.css, "Escolhido com o controle").
 * Coisa pequena cresce mais, e linha larga cresce só uns pontos: na tela, o salto parece o mesmo.
 */
export function lift(el: Element) {
  // Capas e jogos do Início têm o próprio destaque.
  if (!(el instanceof HTMLElement) || el.closest("[data-jogo], [data-i]")) return;
  const box = (el.matches("input.sr-only") ? el.closest("label") : el.dataset.estica !== undefined ? el.closest<HTMLElement>("[data-linha]") : el) ?? el;
  if (box.dataset.vez) return;
  const style = getComputedStyle(box);
  const px = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  const bare = px("padding-left") < 6 && px("border-left-width") === 0 && style.backgroundColor === "rgba(0, 0, 0, 0)" && !box.querySelector(":scope > :is(img, svg):only-child");
  if (bare) {
    const room = { top: ROOM.y, bottom: ROOM.y, left: ROOM.x, right: ROOM.x };
    for (const side of ["top", "right", "bottom", "left"] as const) {
      const extra = Math.max(0, room[side] - px(`padding-${side}`));
      box.style.setProperty(`--p-${side}`, `${px(`padding-${side}`) + extra}px`);
      box.style.setProperty(`--m-${side}`, `${px(`margin-${side}`) - extra}px`);
    }
  }
  const inline = style.display === "inline" && box.getClientRects().length === 1;
  box.style.setProperty("--cresce", String(1 + Math.min(0.1, Math.max(0.01, 13 / Math.max(1, box.offsetWidth)))));
  box.toggleAttribute("data-reta", style.borderRadius === "0px" && box.offsetWidth > 200);
  box.dataset.vez = bare ? (inline ? "texto" : "solta") : "caixa";
}
/** Depois de encolher, volta a ser como era. */
export function drop(el: Element) {
  const box = el.closest<HTMLElement>("[data-vez]");
  if (box) setTimeout(() => !box.contains(document.activeElement) && delete box.dataset.vez, 260);
}

export function land(el: HTMLElement, direction?: Direction) {
  light(el, direction);
  el.focus({ preventScroll: true });
  // Nem tudo que parece focável aceita o foco: quem chama tenta o próximo, em vez de travar aqui.
  if (document.activeElement !== el) return false;
  if (!el.closest("[data-fixed]")) center(el.closest<HTMLElement>("label:has(> input.sr-only)") ?? el);
  return true;
}

/** Sem foco, ou com ele fora da tela: começa pelo primeiro item à vista. */
export function start(): boolean {
  const list = targets();
  const content = list.filter((el) => el.closest("main, [role='dialog']") && !el.closest("[data-volta]"));
  const seen = content.filter(onScreen);
  const first =
    seen.find((el) => el.dataset.on !== undefined) ??
    seen.find((el) => el.closest("[data-first]")) ??
    // Começar no campo de busca abriria o teclado no primeiro toque.
    seen.find((el) => !el.matches('input[type="search"]')) ??
    content[0] ??
    list[0];
  if (!first) return false;
  light(first);
  first.focus({ preventScroll: true });
  return true;
}

/** O foco está em algo que a pessoa vê agora? */
export function focused(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null;
  return el && el !== document.body && el !== document.documentElement && reachable(el) && onScreen(el) ? el : null;
}

/** Rola a página. Toques seguidos somam: cada um conta a partir de onde o anterior vai parar. */
export function roll(sign: 1 | -1, screens = STEP): boolean {
  const page = document.documentElement;
  const max = page.scrollHeight - innerHeight;
  const from = heading(page);
  if (sign > 0 ? from >= max - 2 : from <= 2) return false;
  slideTo(page, "scrollTop", from + sign * innerHeight * screens);
  return true;
}

/** Leva o foco ao elemento mais próximo naquela direção, como em um console. */
export function move(direction: Direction): boolean {
  document.documentElement.dataset.pad = "on";
  const menu = document.activeElement?.closest('[role="menu"]');
  if (menu) {
    // O menu já sabe andar com as setas: só repassa a direção.
    const key = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }[direction];
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    return true;
  }
  const window = dialog();
  const list = targets();
  const from = document.activeElement as HTMLElement | null;
  if (!from || !list.includes(from)) return start();

  const vertical = direction === "up" || direction === "down";
  const sign = direction === "right" || direction === "down" ? 1 : -1;
  const barred = (el: HTMLElement) => !window && el.closest(BARS);
  // Quem chega às abas do jogo cai na que está aberta. Quem volta aos jogos do Início cai no que já estava escolhido.
  const open = (el: HTMLElement) => {
    if (el.dataset.i !== undefined && from.dataset.i === undefined) return el.dataset.on !== undefined;
    const tabs = el.closest("[data-abas]");
    return !tabs || tabs.contains(from) || el.ariaCurrent === "page";
  };
  const others = list.filter((el) => el !== from && open(el)).map((el) => ({ el, box: area(el) }));
  const content = others.filter((o) => !barred(o.el));
  const bars = others.filter((o) => barred(o.el));
  let a: Box = area(from);
  const go = (items: typeof others, reach = Infinity) => rank(a, items, direction).some(({ el, ahead }) => ahead <= reach && land(el, direction));

  const side = bars.filter((o) => o.el.closest(SIDE));
  // Com menu lateral, só ele fica ao lado do conteúdo, e só a barra superior fica acima.
  const across = side.length ? (vertical ? bars.filter((o) => !side.includes(o)) : side) : bars;
  // Subindo até as abas, cai na que está aberta, e não no logotipo ao lado delas.
  const cross = () => (direction === "up" && go(across.filter((o) => o.el.ariaCurrent === "page"))) || go(across);
  if (from.closest(SIDE) && !window) {
    if (vertical) return go(side);
    return direction === "right" && (go(content.filter((o) => onScreen(o.el))) || go(content) || go(bars));
  }
  if (barred(from)) {
    // Sugestões da busca abertas embaixo do campo.
    const hints = bars.filter((o) => o.el.closest("[data-sugestoes]"));
    if (vertical && hints.length && go(hints)) return true;
    if (direction === "left" && side.length) return go(bars.filter((o) => o.el.closest(BARS) === from.closest(BARS))) || go(side);
    // Nas barras, para os lados só há as outras abas. Para cima ou para baixo, volta ao que está à vista.
    if (!vertical) return go(bars.filter((o) => o.el.closest(BARS) === from.closest(BARS)));
    return go(content.filter((o) => onScreen(o.el))) || go(content) || go(bars);
  }
  if (!window && !from.closest("[data-fixed]")) {
    // A página rolou e o foco ficou para trás: continua da borda da tela, e não de onde ele estava.
    if (a.bottom < TOP || a.top > innerHeight) {
      if (!vertical) return start();
      const edge = a.bottom < TOP ? TOP : innerHeight;
      a = { left: a.left, right: a.right, top: edge, bottom: edge };
    }
    if (vertical) return go(content, innerHeight * REACH) || roll(sign) || go(content) || cross();
  }
  // Na ponta de uma fila de capas, seguir para o lado não leva ao topo da tela: a fila acaba ali.
  return go(content) || ((vertical || !from.closest("[data-fila]")) && cross());
}
