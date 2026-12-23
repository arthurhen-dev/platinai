"use client";

import { useEffect, useRef, useState } from "react";

type Direction = "up" | "down" | "left" | "right";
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
    const first = list.find((el) => el.closest("[data-first]")) ?? list.find((el) => el.closest("main")) ?? list[0];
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

function confirm() {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return void move("down");
  if (el instanceof HTMLSelectElement) {
    // Lista nativa não abre pelo controle: cada toque passa para a próxima opção.
    el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (el.ariaHasPopup === "menu") el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  else el.click();
}

const BUTTONS: Record<number, "confirm" | "back" | "previous" | "next" | Direction> = { 0: "confirm", 1: "back", 4: "previous", 5: "next", 12: "up", 13: "down", 14: "left", 15: "right" };
const FIRST_REPEAT = 380;
const REPEAT = 130;

/** Setas do teclado e controle (qualquer um que o Windows reconheça). Só age com a janela em foco, nunca durante o jogo. */
export function useControls({ back, section, arrows }: { back: () => void; section: (step: 1 | -1) => void; /** Setas do teclado também movem o foco */ arrows: boolean }) {
  const [connected, setConnected] = useState(false);
  const actions = useRef({ back, section });
  useEffect(() => {
    actions.current = { back, section };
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
    addEventListener("keydown", onKey);
    addEventListener("mousedown", onMouse);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("mousedown", onMouse);
      onMouse();
    };
  }, [arrows]);

  useEffect(() => {
    let frame = 0;
    const held = new Map<string, number>();
    const run = (action: string) => {
      if (action === "confirm") confirm();
      else if (action === "back") {
        const open = document.querySelector('[role="dialog"][data-state="open"], [role="menu"][data-state="open"]');
        if (open) (document.activeElement ?? document).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        else actions.current.back();
      } else if (action === "previous") actions.current.section(-1);
      else if (action === "next") actions.current.section(1);
      else move(action as Direction);
    };
    // Relógio próprio, e não o dos quadros da tela: com a imagem pesada, um toque rápido não se perde.
    const tick = () => {
      const now = performance.now();
      const pads = navigator.getGamepads().filter((p) => p !== null);
      const down = new Set<string>();
      let scroll = 0;
      for (const pad of pads) {
        pad.buttons.forEach((b, i) => b.pressed && BUTTONS[i] && down.add(BUTTONS[i]));
        const [x = 0, y = 0, , right = 0] = pad.axes;
        if (Math.abs(x) > 0.6 || Math.abs(y) > 0.6) down.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up");
        if (Math.abs(right) > 0.2) scroll = right;
      }
      if (!document.hasFocus()) {
        // O botão apertado no jogo não pode valer aqui quando a janela voltar.
        for (const action of down) held.set(action, Infinity);
        return;
      }
      if (scroll) scrollBy(0, scroll * 18);
      for (const action of down) {
        const next = held.get(action);
        if (next === undefined) {
          held.set(action, ["up", "down", "left", "right"].includes(action) ? now + FIRST_REPEAT : Infinity);
          run(action);
        } else if (now >= next) {
          held.set(action, now + REPEAT);
          run(action);
        }
      }
      for (const action of held.keys()) if (!down.has(action)) held.delete(action);
    };
    const update = () => {
      const any = navigator.getGamepads().some((p) => p !== null);
      setConnected(any);
      clearInterval(frame);
      if (any) frame = window.setInterval(tick, 16);
    };
    update();
    addEventListener("gamepadconnected", update);
    addEventListener("gamepaddisconnected", update);
    return () => {
      clearInterval(frame);
      removeEventListener("gamepadconnected", update);
      removeEventListener("gamepaddisconnected", update);
    };
  }, []);
  return connected;
}
