import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { still } from "./scroll";

/** Quantas capas aparecem de cada lado. A partir daí elas somem aos poucos. */
const SIDE = 5;
/** Rigidez da mola. Com o empurrão inicial, chega em cerca de meio segundo e nunca passa do ponto. */
const STIFF = 12;
const PUSH = 0.55;
/** Velocidade que um pedido novo soma, para a resposta ser imediata. A mola sozinha sairia devagar. */
export const push = (distance: number, stiff = STIFF) => PUSH * stiff * distance;
/** Erro aceito no desenho do caminho, em posições da fila: menos de um pixel. */
const ERROR = 0.002;

/** Distância até o centro, dando a volta na fila pelo lado mais curto. */
export function offset(i: number, pos: number, count: number) {
  const d = i - pos;
  return count < 3 ? d : d - count * Math.round(d / count);
}

export interface Slot {
  transform: string;
  zIndex: number;
  opacity: number;
  /** Quanto a capa escurece, de 0 a 1 */
  shade: number;
}

/** Lugar de uma capa a `d` posições do centro. Vale para valores quebrados: é por eles que a fila passa ao andar. */
export function slot(d: number, count: number): Slot {
  const far = Math.abs(d);
  const side = Math.sign(d);
  // Em fila curta, a capa que dá a volta some antes de trocar de lado, e não pula de uma ponta à outra.
  const edge = count < 3 ? SIDE + 1 : Math.min(SIDE + 1, count / 2);
  const x = far <= 1 ? 120 * far : 62 + 58 * far;
  const z = far <= 1 ? 200 * far : 140 + 60 * far;
  return {
    transform: `translateX(${(side * x - 50).toFixed(3)}%) translateZ(${(-z).toFixed(2)}px) rotateY(${(side * -34 * Math.min(far, 1)).toFixed(3)}deg)`,
    zIndex: 50 - Math.round(far),
    opacity: Number(Math.max(0, Math.min(1, (edge - far) / Math.min(1, edge - 1))).toFixed(3)),
    shade: Number((Math.min(far, SIDE) * 0.15).toFixed(3)),
  };
}

/** Onde termina cada capa parada, em larguras de capa a partir do centro: a 1ª vizinha, a 2ª... (já com a perspectiva) */
const EDGES = [0.5, 1.54, 2.02, 2.45, 2.86];
/** Qual lugar da fila fica neste ponto da tela. `x` é a distância do centro em larguras de capa. */
export const placeAt = (x: number) => Math.sign(x) * EDGES.filter((edge) => Math.abs(x) > edge).length;

interface Motion {
  pos: number;
  /** Posições por segundo */
  speed: number;
  target: number;
}

/** Onde a mola está depois de `seconds`, com a conta exata. */
export function glide({ pos, speed, target }: Motion, seconds: number, stiff = STIFF): Motion {
  const x = pos - target;
  const c = speed + stiff * x;
  const fade = Math.exp(-stiff * seconds);
  return { pos: target + (x + c * seconds) * fade, speed: (speed - stiff * c * seconds) * fade, target };
}

/**
 * O caminho até parar, em poucos pontos: juntos onde a velocidade muda depressa, separados no fim.
 * Toda passagem por uma posição inteira ou meia vira ponto, porque é nelas que uma capa muda de ângulo ou de lado.
 */
export function path(from: Motion): { time: number; pos: number }[] {
  const points = [{ time: 0, pos: from.pos }];
  let time = 0;
  let now = from;
  while (time < 3 && (Math.abs(now.pos - from.target) > ERROR || Math.abs(now.speed) > 0.02)) {
    const pull = STIFF * Math.abs(STIFF * (now.pos - from.target) + 2 * now.speed);
    const step = Math.min(0.06, Math.max(0.008, Math.sqrt((8 * ERROR) / Math.max(pull, 0.01))));
    const next = glide(from, time + step);
    const [low, high] = [Math.min(now.pos, next.pos), Math.max(now.pos, next.pos)];
    const marks: number[] = [];
    for (let m = Math.floor(low * 2) + 1; m / 2 < high; m++) if (m / 2 > low) marks.push(m / 2);
    if (next.pos < now.pos) marks.reverse();
    for (const mark of marks) {
      // Bissecção: em que instante a fila passa exatamente por aqui.
      let [a, b] = [time, time + step];
      for (let n = 0; n < 18; n++) {
        const middle = (a + b) / 2;
        if (glide(from, middle).pos < mark === next.pos > now.pos) a = middle;
        else b = middle;
      }
      points.push({ time: b, pos: mark });
    }
    time += step;
    now = next;
    points.push({ time, pos: now.pos });
  }
  points.push({ time: time + 0.02, pos: from.target });
  return points;
}

/** Os quadros de uma capa neste caminho. Quem dá a volta na fila troca de lado de um quadro para o outro, já invisível. */
export function frames(i: number, points: { time: number; pos: number }[], count: number): (Slot & { offset: number })[] {
  const total = points.at(-1)!.time;
  const list: (Slot & { offset: number })[] = [];
  let last: number | null = null;
  points.forEach(({ time, pos }, k) => {
    const next = points[k + 1];
    const lap = next ? offset(i, (pos + next.pos) / 2, count) - (i - (pos + next.pos) / 2) : last!;
    const at = Math.min(1, time / total);
    if (last !== null && Math.abs(last - lap) > 0.5) list.push({ ...slot(i - pos + last, count), offset: at });
    list.push({ ...slot(i - pos + lap, count), offset: at });
    last = lap;
  });
  return list;
}

const clock = () => Number(document.timeline.currentTime ?? 0);

/**
 * Move a fila até a capa `at`. Cada clique só muda o destino: a fila segue de onde está, na velocidade em que está.
 * O caminho inteiro é entregue pronto à placa de vídeo (transform e opacity): o app pode estar ocupado
 * carregando imagem ou trocando texto que o giro não engasga.
 */
export function useCarousel(order: number[], at: number) {
  const count = order.length;
  const id = order[at];
  const key = order.join();
  const row = useRef<HTMLUListElement>(null);
  const state = useRef({ from: { pos: at, speed: 0, target: at } as Motion, start: 0, id, running: [] as Animation[], turns: [] as ReturnType<typeof setTimeout>[] });

  /** Onde a fila está agora. */
  const where = useCallback(() => {
    const s = state.current;
    return s.running.length ? glide(s.from, Math.max(0, clock() - s.start) / 1000) : { pos: s.from.target, speed: 0, target: s.from.target };
  }, []);

  /** Deixa cada capa no lugar final e, por cima, toca o caminho até lá. */
  const run = useCallback((from: Motion, moving: boolean) => {
    const s = state.current;
    const items = [...(row.current?.children ?? [])] as HTMLElement[];
    const old = s.running;
    const start = clock();
    const batch: Animation[] = [];
    const play = (el: HTMLElement, list: Keyframe[]) => {
      const animation = el.animate(list, duration);
      // Mesmo relógio para todas: a nova começa no instante exato em que a antiga parou, sem voltar um quadro.
      animation.startTime = start;
      batch.push(animation);
    };
    const points = moving ? path(from) : [];
    const duration = moving ? points.at(-1)!.time * 1000 : 0;
    items.forEach((el, i) => {
      const veil = el.querySelector<HTMLElement>("[data-shade]");
      const end = slot(offset(i, from.target, items.length), items.length);
      const list = moving ? frames(i, points, items.length) : [];
      const seen = list.some((f) => f.opacity > 0);
      Object.assign(el.style, { transform: end.transform, opacity: end.opacity, visibility: seen || end.opacity > 0 ? "visible" : "hidden" });
      if (veil) veil.style.opacity = String(end.shade);
      if (!seen) return;
      play(el, list.map((f) => ({ transform: f.transform, opacity: f.opacity, offset: f.offset })));
      if (veil) play(veil, list.map((f) => ({ opacity: f.shade, offset: f.offset })));
    });
    for (const animation of old) animation.cancel();
    // Quem fica na frente só muda quando a fila passa do meio do caminho entre duas capas. A placa de vídeo não faz essa troca.
    const front = (pos: number) => items.forEach((el, i) => (el.style.zIndex = String(slot(offset(i, pos, items.length), items.length).zIndex)));
    s.turns.forEach(clearTimeout);
    const now = clock() - start;
    const turns = points.flatMap(({ time, pos }, k) => (k && Number.isInteger(pos + 0.5) ? [setTimeout(front, time * 1000 - now, points[k + 1].pos)] : []));
    front(moving ? from.pos : from.target);
    Object.assign(s, { from, start, running: batch, turns });
    if (batch.length)
      batch[0].onfinish = () => {
        if (s.running !== batch) return;
        s.running = [];
        front(from.target);
        for (const el of items) if (el.style.opacity === "0") el.style.visibility = "hidden";
      };
  }, []);

  useLayoutEffect(() => {
    const s = state.current;
    const now = where();
    const step = offset(at, now.target, count);
    if (s.id === id) {
      // É o mesmo jogo em outro lugar da fila: ela se arruma sem girar.
      return run({ pos: now.pos + step, speed: now.speed, target: now.target + step }, s.running.length > 0);
    }
    s.id = id;
    const target = now.target + step;
    if (still()) return run({ pos: target, speed: 0, target }, false);
    run({ pos: now.pos, speed: now.speed + push(step), target }, true);
    // `key`: se a fila mudou de ordem, o React repôs o estilo inicial das capas que trocaram de lugar.
  }, [at, id, count, key, run, where]);

  useEffect(() => {
    const s = state.current;
    return () => {
      for (const animation of s.running) animation.cancel();
      s.turns.forEach(clearTimeout);
      s.running = [];
    };
  }, []);

  /** A capa escolhida já chegou ao centro, ou falta bem pouco. */
  const arrived = useCallback(() => {
    const { pos, target } = where();
    return Math.abs(pos - target) < 0.3;
  }, [where]);
  return { row, arrived };
}
