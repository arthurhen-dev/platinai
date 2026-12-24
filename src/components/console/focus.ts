import type { Direction } from "@/lib/controle";

const TARGETS = 'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea, summary, [tabindex="0"]';
/** Barra de abas, topo e rodapé: ficam parados na tela enquanto a página rola. */
const BARS = "header[data-fixed], nav[data-fixed], footer[data-fixed]";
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

const smooth = (): ScrollBehavior => {
  const { motion } = document.documentElement.dataset;
  return motion === "off" || (motion !== "on" && matchMedia("(prefers-reduced-motion: reduce)").matches) ? "instant" : "smooth";
};

export function land(el: HTMLElement) {
  el.focus({ preventScroll: true });
  // Nem tudo que parece focável aceita o foco: quem chama tenta o próximo, em vez de travar aqui.
  if (document.activeElement !== el) return false;
  if (!el.closest("[data-fixed]")) (el.closest("label:has(> input.sr-only)") ?? el).scrollIntoView({ block: "center", inline: "nearest", behavior: smooth() });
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
  first?.focus({ preventScroll: true });
  return Boolean(first);
}

/** O foco está em algo que a pessoa vê agora? */
export function focused(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null;
  return el && el !== document.body && el !== document.documentElement && reachable(el) && onScreen(el) ? el : null;
}

let goal = { top: 0, until: 0 };
/** Rola a página. Toques seguidos somam: a rolagem suave não recomeça do meio a cada um. */
export function roll(sign: 1 | -1, screens = STEP): boolean {
  const page = document.documentElement;
  const max = page.scrollHeight - innerHeight;
  const now = performance.now();
  const from = now < goal.until ? goal.top : scrollY;
  if (sign > 0 ? from >= max - 2 : from <= 2) return false;
  goal = { top: Math.min(max, Math.max(0, from + sign * innerHeight * screens)), until: now + 450 };
  scrollTo({ top: goal.top, behavior: smooth() });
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
  // Quem chega às abas do jogo cai na que está aberta.
  const open = (el: HTMLElement) => {
    const tabs = el.closest("[data-abas]");
    return !tabs || tabs.contains(from) || el.ariaCurrent === "page";
  };
  const others = list.filter((el) => el !== from && open(el)).map((el) => ({ el, box: area(el) }));
  const content = others.filter((o) => !barred(o.el));
  const bars = others.filter((o) => barred(o.el));
  let a: Box = area(from);
  const go = (items: typeof others, reach = Infinity) => rank(a, items, direction).some(({ el, ahead }) => ahead <= reach && land(el));

  if (barred(from)) {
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
    if (vertical) return go(content, innerHeight * REACH) || roll(sign) || go(content) || go(bars);
  }
  return go(content) || go(bars);
}
