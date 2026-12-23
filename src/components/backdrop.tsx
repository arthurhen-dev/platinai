"use client";
/* eslint-disable @next/next/no-img-element -- a imagem vem da CDN da Steam, com troca automática quando falha */

import { useEffect, useRef } from "react";
import { GeneratedCover, useScene } from "./art";

/** Imagem do jogo atrás da página inteira. Rolar embaça aos poucos: --s vai de 0 a 1 na primeira tela e meia. */
export function Backdrop({ game }: { game: { appId: number; name: string; heroUrl: string | null; headerUrl: string | null; wideUrl: string | null } }) {
  const { image, soft } = useScene(game);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const s = Math.min(1, scrollY / (innerHeight * 1.2));
      box.current?.style.setProperty("--s", s.toFixed(3));
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, []);
  return (
    <div ref={box} className="backdrop" aria-hidden="true">
      {image ? (
        <>
          {image}
          <img src={soft} alt="" className="soft soft-1" />
          <img src={soft} alt="" className="soft soft-2" />
        </>
      ) : (
        <GeneratedCover appId={game.appId} name={game.name} title={false} />
      )}
    </div>
  );
}
