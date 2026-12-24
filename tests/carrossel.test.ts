import { describe, expect, it } from "vitest";
import { glide, offset, placeAt, slot } from "@/components/console/carousel";

const x = (d: number, n = 20) => Number(/\+ (-?[\d.]+)%/.exec(String(slot(d, n).transform))![1]);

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
    let [pos, speed, target] = [0, 0, 0];
    for (let frame = 0; frame < 240; frame++) {
      if (frame % 5 === 0 && target < 10) {
        target += 1;
        speed += 0.55 * 12;
      }
      const next = glide(pos, speed, target, 1 / 60);
      expect(next.pos).toBeGreaterThanOrEqual(pos - 1e-9);
      expect(next.pos).toBeLessThanOrEqual(target + 1e-9);
      ({ pos, speed } = next);
    }
    expect(pos).toBeCloseTo(10, 3);
  });
  it("sabe qual lugar da fila foi clicado", () => {
    expect([-1.8, -1, -0.4, 0.4, 1, 1.8, 3].map(placeAt)).toEqual([-2, -1, -0, 0, 1, 2, 5]);
  });
  it("chega ao mesmo lugar com 30 ou 240 quadros por segundo", () => {
    const run = (fps: number) => {
      let s = { pos: 0, speed: 6.6 };
      for (let i = 0; i < fps / 5; i++) s = glide(s.pos, s.speed, 1, 1 / fps);
      return s.pos;
    };
    expect(run(30)).toBeCloseTo(run(240), 6);
  });
});
