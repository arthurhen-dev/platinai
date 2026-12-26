import { describe, expect, it } from "vitest";
import { enrich, guessCategory } from "@/lib/classify";
import { gameState, milestones, overview, percent, shelves, sortGames } from "@/lib/progress";
import { autoRoteiro } from "@/lib/auto-roteiro";
import { CATALOG, CATALOG_NAMES } from "@/lib/catalog";
import { buildRoadmap, nextSteps } from "@/lib/roadmap";
import { timeHref } from "@/lib/links";
import { matches } from "@/lib/text";
import type { Game, PlatinumGuide } from "@/lib/types";

const game = (o: Partial<Game> = {}): Game => ({
  appId: 1, name: "Jogo", coverUrl: null, headerUrl: null, heroUrl: null, wideUrl: null, playtimeMinutes: 0, playtime2Weeks: 0, lastPlayedAt: null,
  achStatus: "ok", unlocked: 0, total: 10, completedAt: null, celebratedAt: null, favorite: false, pinned: false, activeApiName: null, tags: [], ...o,
});
const ach = (name: string, o: { description?: string | null; percent?: number; unlocked?: boolean; missable?: boolean; position?: number } = {}) =>
  enrich(
    { appId: 1, apiName: name, name, description: o.description ?? null, hidden: false, iconUrl: null, iconGrayUrl: null, percent: o.percent ?? null, position: o.position ?? 0 },
    o.unlocked ? { unlockedAt: null } : undefined,
    { isGoal: false, category: null, missable: o.missable ?? null },
    null,
  );

describe("progresso", () => {
  it("só chega a 100% com tudo desbloqueado", () => {
    expect(percent(999, 1000)).toBe(99);
    expect(percent(1, 1000)).toBe(1);
    expect(percent(0, 10)).toBe(0);
    expect(percent(10, 10)).toBe(100);
    expect(percent(0, 0)).toBe(0);
  });
  it("classifica cada jogo", () => {
    expect(gameState(game({ unlocked: 10 }))).toBe("completed");
    expect(gameState(game({ playtimeMinutes: 5 }))).toBe("in_progress");
    expect(gameState(game())).toBe("not_started");
    expect(gameState(game({ achStatus: "none", total: 0 }))).toBe("unavailable");
    expect(gameState(game({ achStatus: "pending", total: 0 }))).toBe("unread");
    expect(gameState(game({ achStatus: "error", unlocked: 4 }))).toBe("in_progress");
  });
  it("ignora jogos sem conquistas na conta de 100%", () => {
    const o = overview([game({ unlocked: 10 }), game({ achStatus: "none", total: 0 }), game({ unlocked: 5 })]);
    expect([o.completable, o.gamePercent, o.remaining]).toEqual([2, 50, 5]);
    expect(milestones(o).achievements).toMatchObject({ reached: [1, 10], next: 50 });
  });
  it("põe jogos sem leitura no fim ao ordenar por conclusão", () => {
    const list = [game({ appId: 1, total: 0, achStatus: "none", name: "A" }), game({ appId: 2, unlocked: 1, name: "B" }), game({ appId: 3, unlocked: 9, name: "C" })];
    expect(sortGames(list, "percent_desc").map((g) => g.appId)).toEqual([3, 2, 1]);
    expect(sortGames(list, "percent_asc").map((g) => g.appId)).toEqual([2, 3, 1]);
  });
});

describe("busca", () => {
  it.each([
    ["Órbita Zero", "orbita"],
    ["Orbita", "ÓRBITA"],
    ["Assassin's Creed® Valhalla", "assassins creed valh"],
    ["The Witcher 3: Wild Hunt", "witcher 3 wild"],
    ["ペルソナ5", "ペルソナ"],
    ["Qualquer", "  "],
  ])("%s é achado por %s", (name, query) => expect(matches(name, query)).toBe(true));
  it("não acha o que não existe", () => {
    expect(matches("Órbita", "marte")).toBe(false);
    expect(matches("Órbita", "???")).toBe(false);
  });
});

describe("estantes do Início", () => {
  const played = "2026-12-20T00:00:00Z";
  it("separa o jogo atual, os mais perto do 100% e os de poucas conquistas", () => {
    const s = shelves([
      game({ appId: 1, unlocked: 7, lastPlayedAt: played }),
      game({ appId: 2, unlocked: 6 }),
      game({ appId: 9, unlocked: 8 }),
      game({ appId: 3, unlocked: 90, total: 100 }),
      game({ appId: 4, unlocked: 4 }),
      game({ appId: 5, unlocked: 10, lastPlayedAt: "2026-12-21T00:00:00Z" }),
      game({ appId: 6, total: 5 }),
      game({ appId: 7, total: 80 }),
      game({ appId: 8, unlocked: 9 }),
    ], [9]);
    expect(s.current?.appId).toBe(1);
    expect(s.closest.map((g) => g.appId)).toEqual([8, 3, 2]);
    expect(s.short.map((g) => g.appId)).toEqual([6]);
  });
  it("não inventa jogo atual para quem nunca jogou", () => expect(shelves([game()]).current).toBeNull());
});

describe("classificação estimada", () => {
  it.each([
    ["Win 10 online matches", "online"],
    ["Conclua um turno com 3 amigos.", "online"],
    ["Collect all relics", "collectible"],
    ["Encontre todos os 15 naufrágios.", "collectible"],
    ["Defeat the boss without taking damage", "challenge"],
    ["Conclua a campanha em menos de 45 minutos", "challenge"],
    ["Complete Chapter 3", "story"],
    ["Conclua o prólogo.", "story"],
    ["Unlock all achievements", "final"],
    ["Desbloqueie todas as outras conquistas.", "final"],
    ["Complete 5 side quests", "side"],
    ["Open a door", "misc"],
  ])("%s → %s", (text, category) => expect(guessCategory("X", text)).toBe(category));
  it("nunca estima que algo é perdível", () => {
    const a = enrich({ appId: 1, apiName: "x", name: "Missable quest", description: "Can be missed", hidden: false, iconUrl: null, iconGrayUrl: null, percent: 1, position: 0 }, undefined, undefined, null);
    expect(a.missable).toBeNull();
  });
});

describe("roteiro", () => {
  it("coloca perdíveis primeiro, depois as mais comuns", () => {
    const map = buildRoadmap([
      ach("comum", { percent: 80 }),
      ach("rara", { percent: 5 }),
      ach("perdivel", { percent: 1, missable: true }),
      ach("feita", { percent: 90, unlocked: true }),
      ach("final", { description: "Unlock all achievements", percent: 99 }),
    ]);
    expect(map.next.map((a) => a.name)).toEqual(["perdivel", "comum", "rara", "final"]);
    expect(map.unchecked).toHaveLength(3);
  });
  it("todo jogo tem roteiro: nenhuma conquista fica de fora nem repete", () => {
    const list = [
      ...Array.from({ length: 30 }, (_, i) => ach(`c${i}`, { percent: 90 - i * 3, position: i })),
      ach("x1", { description: "Collect all the relics", percent: 20 }),
      ach("x2", { description: "Colete todas as moedas", percent: 15 }),
      ach("x3", { description: "Encontre todos os diários", percent: 12 }),
      ach("coop", { description: "Jogue online com um amigo", percent: 70 }),
      ach("fim", { description: "Unlock all achievements", percent: 2 }),
    ];
    const { stages, status } = autoRoteiro(list);
    expect(status).toBe("auto");
    expect(stages.flatMap((s) => s.achievements).sort()).toEqual(list.map((a) => a.apiName).sort());
    expect(stages.map((s) => s.title)).toEqual(["Etapa inicial", "Etapa intermediária", "Etapa avançada", "Colecionáveis", "Online ou cooperativas", "Mais raras", "Conclusão"]);
    expect(stages[0].achievements[0]).toBe("c0");
    expect(stages[0].body).toContain("dos jogadores.");
  });
  it("roteiro aguenta jogo minúsculo, sem porcentagem e gigante", () => {
    expect(autoRoteiro([]).stages).toEqual([]);
    const one = autoRoteiro([ach("só")]);
    expect(one.stages).toHaveLength(1);
    expect(one.stages[0].body).toBe("Raridade não informada pela Steam.");
    const big = autoRoteiro(Array.from({ length: 5000 }, (_, i) => ach(`a${i}`, { percent: i % 100, position: i })));
    expect(big.stages).toHaveLength(6);
    expect(new Set(big.stages.flatMap((s) => s.achievements)).size).toBe(5000);
  });
  it("as fases não mudam quando a pessoa avança", () => {
    const list = (done: number) => Array.from({ length: 24 }, (_, i) => ach(`a${i}`, { percent: 80 - i, unlocked: i < done }));
    expect(autoRoteiro(list(0)).stages).toEqual(autoRoteiro(list(15)).stages);
  });
  it("perdível marcada vira aviso na etapa dela", () => {
    expect(autoRoteiro([ach("a", { percent: 50, missable: true })]).stages[0].warnings[0]).toContain("Pode ser perdida: a.");
  });
  it("catálogo: sem repetição dentro da categoria e com os jogos pedidos", () => {
    for (const c of CATALOG) expect(new Set(c.games.map(([id]) => id)).size, c.slug).toBe(c.games.length);
    expect(new Set(CATALOG.map((c) => c.slug)).size).toBe(CATALOG.length);
    for (const id of [962130, 1097840, 2523720, 1184050]) expect(CATALOG_NAMES.has(id)).toBe(true);
  });
  it("a conquista escolhida para o jogo vem antes de todas", () => {
    const list = [ach("comum", { percent: 90 }), ach("perdivel", { missable: true }), ach("escolhida", { percent: 1 })];
    expect(nextSteps(list, 5, "escolhida").map((a) => a.name)).toEqual(["escolhida", "perdivel", "comum"]);
    // Com roteiro pesquisado, vale a ordem dele, e o que ficou de fora vem depois.
    const guide = { stages: [{ achievements: ["comum"] }, { achievements: ["escolhida"] }] } as unknown as PlatinumGuide;
    expect(nextSteps(list, 5, null, guide).map((a) => a.name)).toEqual(["comum", "escolhida", "perdivel"]);
    expect(nextSteps(list, 1, "escolhida", guide)[0].name).toBe("escolhida");
  });
});

describe("HowLongToBeat", () => {
  it("abre a pesquisa com o nome do jogo, sem os sinais de marca", () => {
    expect(timeHref("DARK SOULS™ III")).toBe("https://howlongtobeat.com/?q=DARK%20SOULS%20III");
    expect(timeHref("Ori & the Blind Forest®")).toBe("https://howlongtobeat.com/?q=Ori%20%26%20the%20Blind%20Forest");
  });
});
