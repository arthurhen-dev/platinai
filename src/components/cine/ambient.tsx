"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { TABS, useActive } from "../nav";

const WIDTH = 192;
const HEIGHT = 108;
/** O cursor passando por cima não conta: só o jogo em que ele para. */
const SETTLE = 130;
/** Sem jogo escolhido, a luz dele ainda fica um pouco antes de voltar ao azul. */
const LINGER = 700;
/** Igual à transição de .cine-cor. */
const FADE = 720;

/**
 * A iluminação da tela. Um clarão azul muda de lugar com a aba aberta e, quando a pessoa para em um jogo, o fundo toma as cores da capa dele.
 * A capa já está na tela: ela é redesenhada bem pequena e embaçada em um canvas, uma vez por jogo, e só a opacidade se move.
 */
export function Ambient() {
  const active = useActive();
  const path = usePathname();
  const at = TABS.findIndex(active);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [one, two] = box.current!.querySelectorAll("canvas");
    let front = one;
    let lit: string | null = null;
    let busy = false;
    let again = false;
    let timer = 0;
    const paint = () => {
      if (busy) return void (again = true);
      const card = document.querySelector("[data-acende]:hover") ?? document.activeElement?.closest("[data-acende]");
      const image = card?.querySelector("img");
      const src = image?.complete && image.naturalWidth ? image.currentSrc : null;
      if (src === lit) return;
      lit = src;
      const back = front === one ? two : one;
      if (image && src) {
        const pen = back.getContext("2d");
        if (!pen) return;
        const scale = Math.max(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight) * 1.3;
        const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
        // Escurecida aqui mesmo: o texto da página fica por cima e precisa continuar legível com qualquer capa.
        pen.filter = "blur(11px) saturate(1.5) brightness(0.62)";
        pen.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
        back.style.opacity = "1";
      }
      front.style.opacity = "0";
      front = back;
      busy = true;
      setTimeout(() => {
        busy = false;
        if (again) paint();
        again = false;
      }, FADE);
    };
    const look = (e: Event) => {
      clearTimeout(timer);
      const to = e.target instanceof Element && e.target.closest("[data-acende]");
      timer = window.setTimeout(paint, to ? SETTLE : LINGER);
    };
    document.addEventListener("pointerover", look);
    document.addEventListener("focusin", look);
    timer = window.setTimeout(paint, SETTLE);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", look);
      document.removeEventListener("focusin", look);
      // A página mudou: a cor do jogo de antes sai com ela.
      one.style.opacity = two.style.opacity = "0";
    };
  }, [path]);
  return (
    <div ref={box} className="cine-ambiente" aria-hidden="true">
      <canvas width={WIDTH} height={HEIGHT} className="cine-cor" />
      <canvas width={WIDTH} height={HEIGHT} className="cine-cor" />
      <span className="cine-clarao" style={{ "--aba": at < 0 ? 5 : at } as React.CSSProperties} />
    </div>
  );
}
