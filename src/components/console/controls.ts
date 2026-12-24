"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { type Direction, type PadAction, padOf, readPad } from "@/lib/controle";

/** Pede o teclado na tela para o campo em `detail`. */
export const TYPE_EVENT = "platin:teclado";
/** O teclado na tela fica com os botões enquanto está aberto. */
let typing: ((action: PadAction) => boolean) | null = null;
export function onTyping(handler: (action: PadAction) => boolean) {
  typing = handler;
  return () => {
    if (typing === handler) typing = null;
  };
}

const TARGETS = 'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea, summary, [tabindex="0"]';

const visible = (el: HTMLElement) => {
  if (el.tabIndex < 0 || el.closest("[inert], [aria-hidden='true']")) return false;
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden";
};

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
  const root: ParentNode = document.querySelector('[role="dialog"][data-state="open"]') ?? document;
  const list = [...root.querySelectorAll<HTMLElement>(TARGETS)].filter(visible);
  const from = document.activeElement as HTMLElement | null;
  if (!from || from === document.body || !list.includes(from)) {
    const first = list.find((el) => el.closest("[data-first]")) ?? list.find((el) => el.closest("main") && !el.closest("[data-volta]")) ?? list[0];
    first?.focus({ preventScroll: true });
    return Boolean(first);
  }
  const a = from.getBoundingClientRect();
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "right" || direction === "down" ? 1 : -1;
  let best: { el: HTMLElement; score: number } | null = null;
  for (const el of list) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    // Distância entre as bordas na direção pedida e desvio para os lados.
    const ahead = horizontal ? (sign > 0 ? b.left - a.right : a.left - b.right) : sign > 0 ? b.top - a.bottom : a.top - b.bottom;
    const middle = horizontal ? (b.left + b.right - a.left - a.right) / 2 : (b.top + b.bottom - a.top - a.bottom) / 2;
    if (middle * sign <= 2 || ahead < -Math.min(horizontal ? a.width : a.height, horizontal ? b.width : b.height) * 0.6) continue;
    const overlap = horizontal ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const score = Math.max(0, ahead) + (overlap > 0 ? 0 : -overlap * 2.5 + 40);
    if (!best || score < best.score) best = { el, score };
  }
  if (!best) return false;
  best.el.focus({ preventScroll: true });
  if (!best.el.closest("[data-fixed]")) {
    const { motion } = document.documentElement.dataset;
    const still = motion === "off" || (motion !== "on" && matchMedia("(prefers-reduced-motion: reduce)").matches);
    best.el.scrollIntoView({ block: "center", inline: "nearest", behavior: still ? "auto" : "smooth" });
  }
  return true;
}

const TEXT = /^(text|search|email|url|tel|password|number)$/;

function confirm() {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return void move("down");
  if (el instanceof HTMLSelectElement) {
    // Lista nativa não abre pelo controle: cada toque passa para a próxima opção.
    el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && TEXT.test(el.type))) dispatchEvent(new CustomEvent(TYPE_EVENT, { detail: el }));
  else press(el);
}

function press(el: HTMLElement) {
  if (el.ariaHasPopup === "menu") el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  else el.click();
}

const OPEN = '[role="dialog"][data-state="open"], [role="menu"][data-state="open"]';
const escape = () => (document.activeElement ?? document).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
const shown = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find(visible);

/** Vai para a busca desta tela. Onde não há busca, `elsewhere` leva à Biblioteca e o campo abre assim que aparecer. */
function search(elsewhere: () => void) {
  const open = () => {
    const field = shown('main input[type="search"]');
    if (!field) return false;
    document.documentElement.dataset.pad = "on";
    scrollTo({ top: 0, behavior: "instant" });
    field.focus({ preventScroll: true });
    dispatchEvent(new CustomEvent(TYPE_EVENT, { detail: field }));
    return true;
  };
  if (open()) return;
  elsewhere();
  const until = Date.now() + 4000;
  const timer = setInterval(() => (open() || Date.now() > until) && clearInterval(timer), 100);
}

const REPEATS = new Set<PadAction>(["up", "down", "left", "right", "pageUp", "pageDown"]);
const FIRST_REPEAT = 380;
const REPEAT = 130;

/** Nome do último controle usado. Quem alterna entre dois vê sempre os botões do que está na mão. */
let last: string | null = null;
const watchers = new Set<() => void>();
function hold(id: string | null) {
  if (last === id) return;
  last = id;
  for (const notify of watchers) notify();
}
const watch = (notify: () => void) => {
  watchers.add(notify);
  return () => void watchers.delete(notify);
};
/** Controle em uso, ou null sem nenhum ligado. */
export const usePadId = () => useSyncExternalStore(watch, () => last, () => null);

interface Actions {
  back: () => void;
  section: (step: 1 | -1) => void;
  home: () => void;
  library: () => void;
  /** Coloca na lista o jogo em foco */
  list: (appId: number) => void;
}

/** Setas do teclado e controle (qualquer um que o Windows reconheça). Só age com a janela em foco, nunca durante o jogo. */
export function useControls({ arrows, ...now }: Actions & { /** Setas do teclado também movem o foco */ arrows: boolean }) {
  const actions = useRef<Actions>(now);
  useEffect(() => {
    actions.current = now;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!arrows && !document.documentElement.dataset.pad) return;
      const el = e.target as HTMLElement;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || el.matches("input, textarea, select")) return;
      const direction = ({ ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as const)[e.key];
      if (direction && move(direction)) e.preventDefault();
    };
    const onMouse = () => delete document.documentElement.dataset.pad;
    // Quando a página rola por baixo do cursor parado, o navegador também avisa movimento, só que de zero.
    const onMove = (e: MouseEvent) => (Math.abs(e.movementX) + Math.abs(e.movementY) > 2 ? onMouse() : undefined);
    addEventListener("keydown", onKey);
    addEventListener("mousedown", onMouse);
    addEventListener("mousemove", onMove);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("mousedown", onMouse);
      removeEventListener("mousemove", onMove);
      onMouse();
    };
  }, [arrows]);

  useEffect(() => {
    let timer = 0;
    const held = new Map<PadAction, number>();
    const run = (action: PadAction) => {
      if (typing?.(action)) return;
      const open = document.querySelector(OPEN);
      if (action === "confirm") return confirm();
      if (action === "back") return void (open ? escape() : actions.current.back());
      if (action === "up" || action === "down" || action === "left" || action === "right") return void move(action);
      if (action === "menu") {
        document.documentElement.dataset.pad = "on";
        if (document.querySelector('[role="menu"][data-state="open"]')) return void escape();
        const profile = !open && shown("[data-perfil]");
        if (profile) press(profile);
        return;
      }
      // Com uma janela aberta, só vale andar, confirmar e voltar.
      if (open) return;
      if (action === "pageUp" || action === "pageDown") return scrollBy({ top: innerHeight * (action === "pageUp" ? -0.8 : 0.8), behavior: "smooth" });
      if (action === "previous") actions.current.section(-1);
      else if (action === "next") actions.current.section(1);
      else if (action === "home") actions.current.home();
      else if (action === "search") search(actions.current.library);
      else if (action === "list") {
        const button = shown("main [data-lista]");
        const game = /^\/jogo\/(\d+)/.exec(document.activeElement?.closest("a")?.getAttribute("href") ?? "");
        if (button) button.click();
        else if (game) actions.current.list(Number(game[1]));
      }
    };
    // Relógio próprio, e não o dos quadros da tela: com a imagem pesada, um toque rápido não se perde.
    const tick = () => {
      const now = performance.now();
      const down = new Set<PadAction>();
      let scroll = 0;
      for (const pad of navigator.getGamepads()) {
        if (!pad) continue;
        const read = readPad(pad);
        for (const action of read.down) down.add(action);
        if (read.scroll) scroll = read.scroll;
        if (read.down.size || read.scroll) hold(pad.id);
      }
      if (!document.hasFocus()) {
        // O botão apertado no jogo não pode valer aqui quando a janela voltar.
        for (const action of down) held.set(action, Infinity);
        return;
      }
      if (scroll) scrollBy({ top: scroll * 18, behavior: "instant" });
      for (const action of down) {
        const next = held.get(action);
        if (next === undefined) {
          held.set(action, REPEATS.has(action) ? now + FIRST_REPEAT : Infinity);
          run(action);
        } else if (now >= next) {
          held.set(action, now + REPEAT);
          run(action);
        }
      }
      for (const action of held.keys()) if (!down.has(action)) held.delete(action);
    };
    const update = () => {
      const pads = navigator.getGamepads().filter((p) => p !== null);
      if (!pads.some((p) => p.id === last)) hold(pads[0]?.id ?? null);
      clearInterval(timer);
      if (pads.length) timer = window.setInterval(tick, 16);
    };
    update();
    addEventListener("gamepadconnected", update);
    addEventListener("gamepaddisconnected", update);
    return () => {
      clearInterval(timer);
      removeEventListener("gamepadconnected", update);
      removeEventListener("gamepaddisconnected", update);
    };
  }, []);

  const id = usePadId();
  return id === null ? null : padOf(id);
}
