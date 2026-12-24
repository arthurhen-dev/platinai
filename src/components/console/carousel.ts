import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/** Quantas capas aparecem de cada lado. A partir daí elas somem aos poucos. */
const SIDE = 5;
/** Rigidez da mola. Com o empurrão inicial, chega em cerca de meio segundo e nunca passa do ponto. */
const STIFF = 12;
const PUSH = 0.55;

/** Distância até o centro, dando a volta na fila pelo lado mais curto. */
export function offset(i: number, pos: number, count: number) {
  const d = i - pos;
  return count < 3 ? d : d - count * Math.round(d / count);
}

/** Lugar de uma capa a `d` posições do centro. Vale para valores quebrados: é por eles que a fila passa ao andar. */
export function slot(d: number, count: number): React.CSSProperties {
  const far = Math.abs(d);
  const side = Math.sign(d);
  const near = Math.min(far, 1);
  // Em fila curta, a capa que dá a volta some antes de trocar de lado, e não pula de uma ponta à outra.
  const edge = count < 3 ? SIDE + 1 : Math.min(SIDE + 1, count / 2);
  const opacity = Math.max(0, Math.min(1, (edge - far) / Math.min(1, edge - 1)));
  const x = far <= 1 ? 120 * far : 62 + 58 * far;
  const z = far <= 1 ? 200 * far : 140 + 60 * far;
  return {
    transform: `translateX(calc(-50% + ${(side * x).toFixed(3)}%)) translateZ(${(-z).toFixed(2)}px) rotateY(${(side * -34 * near).toFixed(3)}deg)`,
    zIndex: 50 - Math.round(far),
    filter: `brightness(${(1 - Math.min(far, SIDE) * 0.15).toFixed(3)})`,
    opacity: Number(opacity.toFixed(3)),
    visibility: opacity > 0 ? "visible" : "hidden",
  };
}

/** Onde termina cada capa parada, em larguras de capa a partir do centro: a 1ª vizinha, a 2ª... (já com a perspectiva) */
const EDGES = [0.5, 1.54, 2.02, 2.45, 2.86];
/** Qual lugar da fila fica neste ponto da tela. `x` é a distância do centro em larguras de capa. */
export const placeAt = (x: number) => Math.sign(x) * EDGES.filter((edge) => Math.abs(x) > edge).length;

/** Um passo da mola, com a conta exata: não depende de quantos quadros por segundo a tela faz. */
export function glide(pos: number, speed: number, target: number, seconds: number) {
  const x = pos - target;
  const c = speed + STIFF * x;
  const fade = Math.exp(-STIFF * seconds);
  return { pos: target + (x + c * seconds) * fade, speed: (speed - STIFF * c * seconds) * fade };
}

const still = () => {
  const { motion } = document.documentElement.dataset;
  return motion === "off" || (motion !== "on" && matchMedia("(prefers-reduced-motion: reduce)").matches);
};

/**
 * Move a fila até a capa `at`. Cada clique só muda o destino: a fila segue de onde está, na velocidade em que está.
 * Assim, clicar dez vezes seguidas vira um giro só, e não dez animações cortadas.
 */
export function useCarousel(order: number[], at: number) {
  const count = order.length;
  const id = order[at];
  const key = order.join();
  const row = useRef<HTMLUListElement>(null);
  const state = useRef({ pos: at, speed: 0, target: at, id, frame: 0, time: 0 });

  const place = useCallback(() => {
    const items = row.current?.children;
    if (!items) return;
    for (let i = 0; i < items.length; i++) Object.assign((items[i] as HTMLElement).style, slot(offset(i, state.current.pos, items.length), items.length));
  }, []);

  useLayoutEffect(() => {
    const s = state.current;
    const step = offset(at, s.target, count);
    if (s.id === id) {
      // É o mesmo jogo em outro lugar da fila: ela se arruma sem girar.
      s.pos += step;
      s.target += step;
      return place();
    }
    s.id = id;
    s.target += step;
    if (still()) {
      s.pos = s.target;
      s.speed = 0;
      return place();
    }
    s.speed += PUSH * STIFF * step;
    if (s.frame) return;
    s.time = performance.now();
    const tick = (now: number) => {
      const next = glide(s.pos, s.speed, s.target, Math.min(Math.max(now - s.time, 0), 64) / 1000);
      s.time = now;
      const done = Math.abs(next.pos - s.target) < 0.002 && Math.abs(next.speed) < 0.02;
      s.pos = done ? s.target : next.pos;
      s.speed = done ? 0 : next.speed;
      place();
      s.frame = done ? 0 : requestAnimationFrame(tick);
    };
    s.frame = requestAnimationFrame(tick);
    // `key`: se a fila mudou de ordem, o React repôs o estilo inicial das capas que trocaram de lugar.
  }, [at, id, count, key, place]);

  useEffect(() => {
    const s = state.current;
    return () => {
      cancelAnimationFrame(s.frame);
      s.frame = 0;
    };
  }, []);

  /** A capa escolhida já chegou ao centro, ou falta bem pouco. */
  const arrived = useCallback(() => Math.abs(state.current.pos - state.current.target) < 0.3, []);
  return { row, arrived };
}
