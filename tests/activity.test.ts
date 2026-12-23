import { describe, expect, test } from "vitest";
import { averageCompletion, buildActivity, type PlaySession } from "@/lib/activity";

// 21/12/2026 20:00 em Brasília
const now = new Date("2026-12-21T23:00:00Z");
const s = (startedAt: string, endedAt: string, gameName = "A", source: PlaySession["source"] = "live"): PlaySession => ({ appId: 1, gameName, startedAt, endedAt, source });

describe("atividade", () => {
  test("a última sessão junta jogos trocados em sequência e conta as conquistas dela", () => {
    const a = buildActivity({
      now,
      sessions: [s("2026-12-21T18:00:00Z", "2026-12-21T19:00:00Z", "A"), s("2026-12-21T19:10:00Z", "2026-12-21T20:40:00Z", "B"), s("2026-12-20T18:00:00Z", "2026-12-20T18:30:00Z")],
      unlocks: ["2026-12-21T18:30:00Z", "2026-12-21T20:45:00Z", "2026-12-20T18:10:00Z"],
    });
    expect(a.session.bars).toHaveLength(2);
    expect(a.session).toMatchObject({ achievements: 2, minutes: 150 });
    expect(a.session.bars[1].detail).toContain("A e B");
  });

  test("conquistas sem sessão registrada viram sessões estimadas, sem horas inventadas", () => {
    const a = buildActivity({ now, sessions: [], unlocks: ["2026-12-10T18:00:00Z", "2026-12-10T19:30:00Z", "2026-12-12T10:00:00Z"] });
    expect(a.session.bars.map((b) => [b.achievements, b.minutes])).toEqual([[2, null], [1, null]]);
    expect(a.session.minutes).toBeNull();
    expect(a.month.minutes).toBe(0);
  });

  test("semana são os últimos 7 dias no horário de Brasília e mês os últimos 30", () => {
    const a = buildActivity({
      now,
      sessions: [],
      // 22/12 01:30 UTC ainda é futuro; 21/12 02:00 UTC é dia 20 em Brasília
      unlocks: ["2026-12-21T02:00:00Z", "2026-12-21T12:00:00Z", "2026-12-15T12:00:00Z", "2026-12-14T12:00:00Z", "2026-11-22T12:00:00Z", "2026-11-21T12:00:00Z"],
    });
    expect(a.week.bars).toHaveLength(7);
    expect(a.week.bars.map((b) => b.achievements)).toEqual([1, 0, 0, 0, 0, 1, 1]);
    expect(a.week.achievements).toBe(3);
    expect(a.month.bars).toHaveLength(30);
    expect(a.month.achievements).toBe(5);
  });

  test("uma sessão que passa da meia-noite divide as horas entre os dois dias", () => {
    // 22:00 de 19/12 até 01:30 de 20/12 em Brasília
    const a = buildActivity({ now, sessions: [s("2026-12-20T01:00:00Z", "2026-12-20T04:30:00Z")], unlocks: [] });
    expect(a.week.bars.slice(4).map((b) => b.minutes)).toEqual([120, 90, 0]);
    expect(a.week.minutes).toBe(210);
  });

  test("mostra no máximo as 12 sessões mais recentes, da mais antiga para a mais nova", () => {
    const sessions = Array.from({ length: 20 }, (_, i) => s(`2026-12-${String(i + 1).padStart(2, "0")}T12:00:00Z`, `2026-12-${String(i + 1).padStart(2, "0")}T13:00:00Z`));
    const bars = buildActivity({ now, sessions, unlocks: [] }).session.bars;
    expect(bars).toHaveLength(12);
    expect(bars[0].label).toBe("09/12");
    expect(bars[11].label).toBe("20/12");
  });

  test("a média por jogo ignora jogos sem conquistas e nunca jogados", () => {
    const g = (unlocked: number, total: number, playtimeMinutes = 10) => ({ unlocked, total, playtimeMinutes, achStatus: total ? ("ok" as const) : ("none" as const) });
    expect(averageCompletion([g(5, 10), g(10, 10), g(0, 0), g(0, 20, 0)])).toEqual({ percent: 75, games: 2 });
    expect(averageCompletion([])).toBeNull();
  });
});
