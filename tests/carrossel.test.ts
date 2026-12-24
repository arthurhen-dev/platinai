import { describe, expect, it } from "vitest";
import { frames, glide, offset, path, placeAt, push, slot } from "@/components/console/carousel";

const left = (transform: string) => Number(/translateX\((-?[\d.]+)%/.exec(transform)![1]);
const x = (d: number, n = 20) => left(slot(d, n).transform);

describe("carrossel do Início", () => {
  it("dá a volta pelo lado mais curto", () => {
    expect(offset(19, 0, 20)).toBe(-1);
    expect(offset(0, 19, 20)).toBe(1);
    expect(offset(1, 40, 20)).toBe(1);
    expect(offset(1, 0, 2)).toBe(1);
  });
  it("não tem degrau entre um lugar e o seguinte", () => {
    for (let d = -6; d < 6; d += 0.01) {
      expect(Math.abs(x(d + 0.01) - x(d))).toBeLessThan(1.5);
      expect(Math.abs(Number(slot(d + 0.01, 20).opacity) - Number(slot(d, 20).opacity))).toBeLessThan(0.02);
    }
  });
  it("em fila curta, a capa que dá a volta já sumiu", () => {
    for (const n of [3, 4, 5, 7, 8, 11]) {
      expect(slot(n / 2, n).opacity).toBe(0);
      expect(slot(1, n).opacity).toBe(1);
    }
    expect(slot(1, 2).opacity).toBe(1);
  });
  it("muitos cliques viram um giro só: nunca volta nem passa do destino", () => {
    let s = { pos: 0, speed: 0, target: 0 };
    for (let frame = 0; frame < 240; frame++) {
      if (frame % 5 === 0 && s.target < 10) s = { ...s, speed: s.speed + 0.55 * 12, target: s.target + 1 };
      const next = glide(s, 1 / 60);
      expect(next.pos).toBeGreaterThanOrEqual(s.pos - 1e-9);
      expect(next.pos).toBeLessThanOrEqual(s.target + 1e-9);
      s = next;
    }
    expect(s.pos).toBeCloseTo(10, 3);
  });
  it("sabe qual lugar da fila foi clicado", () => {
    expect([-1.8, -1, -0.4, 0.4, 1, 1.8, 3].map(placeAt)).toEqual([-2, -1, -0, 0, 1, 2, 5]);
  });
  it("a rolagem da página, mais macia, também não passa do ponto quando os toques somam", () => {
    let s = { pos: 0, speed: push(400, 9), target: 400 };
    for (let frame = 0; frame < 180; frame++) {
      if (frame === 8 || frame === 16) s = { ...s, speed: s.speed + push(400, 9), target: s.target + 400 };
      const next = glide(s, 1 / 60, 9);
      expect(next.pos).toBeGreaterThanOrEqual(s.pos - 1e-9);
      expect(next.pos).toBeLessThanOrEqual(s.target + 1e-6);
      s = next;
    }
    expect(s.pos).toBeCloseTo(1200, 2);
  });
  it("chega ao mesmo lugar com 30 ou 240 quadros por segundo", () => {
    const run = (fps: number) => {
      let s = { pos: 0, speed: 6.6, target: 1 };
      for (let i = 0; i < fps / 5; i++) s = glide(s, 1 / fps);
      return s.pos;
    };
    expect(run(30)).toBeCloseTo(run(240), 6);
  });
  it("os quadros entregues à placa de vídeo seguem a mola, sem capa atravessando a tela", () => {
    for (const [count, from] of [[20, { pos: 0.4, speed: 30, target: 5 }], [20, { pos: 19, speed: -12, target: 17 }], [7, { pos: 0, speed: 20, target: 3 }], [8, { pos: 2.3, speed: -9, target: 4 }]] as const) {
      const points = path(from);
      const total = points.at(-1)!.time;
      expect(points.length).toBeLessThan(90);
      expect(total).toBeLessThan(1.4);
      for (let i = 0; i < count; i++) {
        const list = frames(i, points, count);
        expect(list[0].offset).toBe(0);
        const end = slot(offset(i, from.target, count), count);
        if (end.opacity) expect(list.at(-1)).toEqual({ ...end, offset: 1 });
        else expect(list.at(-1)!.opacity).toBe(0);
        for (let t = 0; t < total; t += 0.004) {
          const k = Math.max(1, list.findIndex((f) => f.offset > t / total));
          const [a, b] = [list[k - 1], list[k]];
          const part = (t / total - a.offset) / (b.offset - a.offset || 1);
          const real = slot(offset(i, glide(from, t).pos, count), count);
          if (Math.max(real.opacity, a.opacity, b.opacity) < 0.02) continue;
          expect(Math.abs(left(a.transform) + (left(b.transform) - left(a.transform)) * part - left(real.transform))).toBeLessThan(1);
        }
      }
    }
  });
});
