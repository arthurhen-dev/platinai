"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { type PadAction, padOf, readPad } from "@/lib/controle";
import { focused, land, move, roll, shown, start, unlight } from "./focus";
import { still } from "./scroll";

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

const TEXT = /^(text|search|email|url|tel|password|number)$/;

function confirm() {
  const el = document.activeElement?.closest('[role="menu"]') ? (document.activeElement as HTMLElement) : focused();
  // Nada escolhido, ou a escolha ficou fora da tela: primeiro mostra onde a pessoa está.
  if (!el) return void start();
  if (el instanceof HTMLSelectElement) {
    // Lista nativa não abre pelo controle: cada toque passa para a próxima opção.
    el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && TEXT.test(el.type))) dispatchEvent(new CustomEvent(TYPE_EVENT, { detail: el }));
  else press(el);
}

function press(el: HTMLElement) {
  // O botão do controle afunda na mão: o que foi escolhido afunda junto.
  const face = el.querySelector<HTMLElement>(".salta") ?? el;
  if (!still()) face.animate({ transform: ["none", "scale(0.95)", "none"] }, { duration: 170, easing: "ease-out" });
  if (el.ariaHasPopup === "menu") el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  else el.click();
}

const OPEN = '[role="dialog"][data-state="open"], [role="menu"][data-state="open"]';
const escape = () => (document.activeElement ?? document).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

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
  settings: () => void;
  library: () => void;
  /** Coloca na lista o jogo em foco */
  list: (appId: number) => void;
}

/** O controle está em uso, e não só ligado: some o que é do mouse (globals.css). */
const using = () => document.documentElement.dataset.controle !== undefined;

/** Troca entre as abas de dentro da página, como Roteiro e Conquistas. Da última volta para a primeira. */
function innerTab(step: 1 | -1): boolean {
  const tabs = [...document.querySelectorAll<HTMLElement>("main [data-abas] a")];
  if (!tabs.length) return false;
  const next = tabs[(tabs.findIndex((t) => t.ariaCurrent === "page") + step + tabs.length) % tabs.length];
  document.documentElement.dataset.pad = "on";
  next.click();
  land(next);
  return true;
}

/**
 * A Steam aberta costuma transformar o controle em teclado e mouse na área de trabalho. O mesmo toque chega
 * duas vezes: pelo controle e como tecla ou clique. Vale só o do controle.
 */
const ECHO = 150;
/** Alavanca gasta fica um pouco torta parada. Só conta como uso quando passa daqui. */
const LEANING = 0.5;
const KEYS: Record<string, PadAction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "confirm", " ": "confirm", Escape: "back" };
const WAYS = new Set<PadAction>(["up", "down", "left", "right"]);
const pressed = new Map<PadAction, number>();
/** O eco às vezes chega antes do próprio controle: aí quem fica de fora é o controle. */
const keyed = new Map<PadAction, number>();
const EARLY = 60;
let leaning = -Infinity;
function echo(e: Event) {
  if (!e.isTrusted || last === null) return false;
  const now = performance.now();
  const down = new Set(navigator.getGamepads().flatMap((p) => (p ? [...readPad(p).down] : [])));
  for (const [action, at] of pressed) if (now - at < ECHO) down.add(action);
  // Setas: só a mesma direção. O resto: qualquer botão apertado agora, porque a Steam pode mandar qualquer tecla por ele.
  const action = e instanceof KeyboardEvent ? KEYS[e.key] : undefined;
  return action && WAYS.has(action) ? down.has(action) : [...down].some((a) => !WAYS.has(a));
}

/** Setas do teclado e controle (qualquer um que o Windows reconheça). Só age com a janela em foco, nunca durante o jogo. */
export function useControls({ arrows, path, ...now }: Actions & { /** Setas do teclado também movem o foco */ arrows: boolean; path: string }) {
  const actions = useRef<Actions>(now);
  const walk = useRef(arrows);
  useEffect(() => {
    actions.current = now;
    walk.current = arrows;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!walk.current && !document.documentElement.dataset.pad) return;
      const el = e.target as HTMLElement;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || el.matches("input, textarea, select")) return;
      const direction = ({ ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as const)[e.key];
      if (direction && move(direction)) e.preventDefault();
    };
    const onMouse = () => {
      delete document.documentElement.dataset.pad;
      delete document.documentElement.dataset.controle;
    };
    // Quando a página rola por baixo do cursor parado, o navegador também avisa movimento, só que de zero.
    const onMove = (e: MouseEvent) => (Math.abs(e.movementX) + Math.abs(e.movementY) > 2 && performance.now() - leaning > ECHO ? onMouse() : undefined);
    const mute = (e: Event) => {
      if (!echo(e)) {
        const action = e.isTrusted && e.type === "keydown" && KEYS[(e as KeyboardEvent).key];
        // Só conta a tecla que já fez a mesma coisa que o botão faria.
        if (action && (action === "confirm" || (WAYS.has(action) && (walk.current || document.documentElement.dataset.pad)))) keyed.set(action, performance.now());
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const doubled = ["keydown", "keyup", "pointerdown", "mousedown", "pointerup", "mouseup", "click"];
    // Antes de todo mundo: o eco não pode chegar nem aos botões nem às janelas abertas.
    for (const type of doubled) addEventListener(type, mute, { capture: true });
    const onOut = (e: FocusEvent) => e.target instanceof Element && unlight(e.target);
    addEventListener("focusout", onOut);
    addEventListener("keydown", onKey);
    addEventListener("mousedown", onMouse);
    addEventListener("mousemove", onMove);
    return () => {
      for (const type of doubled) removeEventListener(type, mute, { capture: true });
      removeEventListener("focusout", onOut);
      removeEventListener("keydown", onKey);
      removeEventListener("mousedown", onMouse);
      removeEventListener("mousemove", onMove);
      onMouse();
    };
  }, []);

  // Tela nova aberta pelo controle: o foco já começa nela, assim que o conteúdo chega.
  useEffect(() => {
    if (!using()) return;
    const until = Date.now() + 4000;
    const timer = setInterval(() => {
      const free = !document.activeElement || document.activeElement === document.body;
      if (free && using() && document.querySelector("main a[href], main button:not([data-volta] *)")) start();
      if (!free || !using() || Date.now() > until) clearInterval(timer);
    }, 80);
    return () => clearInterval(timer);
  }, [path]);

  useEffect(() => {
    let timer = 0;
    /** Pontos por passo do relógio. Acelera e freia, em vez de a página arrancar e parar seca. */
    let pace = 0;
    const held = new Map<PadAction, number>();
    const run = (action: PadAction) => {
      pressed.set(action, performance.now());
      document.documentElement.dataset.controle = "";
      if (performance.now() - (keyed.get(action) ?? -Infinity) < EARLY) return void keyed.delete(action);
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
      if (action === "pageUp" || action === "pageDown") {
        const step = action === "pageUp" ? -1 : 1;
        return void (innerTab(step) || roll(step, 0.8));
      }
      if (action === "previous" || action === "next") {
        // Na página do jogo, as abas mais próximas são Roteiro e Conquistas. Nas outras telas, as do app.
        const step = action === "previous" ? -1 : 1;
        return void (innerTab(step) || actions.current.section(step));
      }
      if (action === "home") actions.current.home();
      else if (action === "settings") actions.current.settings();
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
        if (Math.abs(read.scroll) > LEANING) leaning = now;
        if (read.down.size || read.scroll) hold(pad.id);
      }
      if (!document.hasFocus()) {
        // O botão apertado no jogo não pode valer aqui quando a janela voltar.
        for (const action of down) held.set(action, Infinity);
        return;
      }
      if (scroll && leaning === now) document.documentElement.dataset.controle = "";
      pace += (scroll * 20 - pace) * (still() ? 1 : 0.22);
      if (Math.abs(pace) > 0.5) scrollBy({ top: pace, behavior: "instant" });
      else pace = 0;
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
