import { afterEach, describe, expect, it, vi } from "vitest";
import { PERDIVEIS } from "@/content/perdiveis";
import { findArt } from "@/lib/arte";
import { artName, sameGame } from "@/lib/arte-nome";
import { roteiroFacts, roteiroMissable } from "@/lib/roteiros";

describe("arte de divulgação", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reconhece o mesmo jogo entre lojas, sem confundir com outro", () => {
    expect(sameGame("ELDEN RING", "ELDEN RING")).toBe(0);
    expect(sameGame("DEATH STRANDING DIRECTOR'S CUT", "Death Stranding Director’s Cut")).toBe(0);
    expect(sameGame("Dragon Age II", "Dragon Age 2")).toBe(0);
    expect(sameGame("Resident Evil 3", "RESIDENT EVIL 3 for Xbox")).toBe(1);
    expect(sameGame("Assetto Corsa", "Assetto Corsa Ultimate Edition")).toBe(1);
    expect(sameGame("Deus Ex: Human Revolution - Director's Cut", "DEUS EX: HUMAN REVOLUTION")).toBe(2);
    expect(sameGame("Resident Evil 4", "Resident Evil 4 - Separate Ways")).toBe(9);
    expect(sameGame("Resident Evil 4", "resident evil 4 (2005)")).toBe(9);
    expect(sameGame("Outlast", "Outlast 2")).toBe(9);
    expect(sameGame("???", "!!!")).toBe(9);
    expect(artName("Legacy").base).toBe("legacy");
  });

  const store = (images: object[], title = "Jogo Bom") => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      return Response.json(
        url.includes("autosuggest")
          ? { Results: [{ Products: [{ ProductId: "A1", Type: "Game", Title: title }, { ProductId: "B2", Type: "Durable", Title: title }] }] }
          : { Products: [{ LocalizedProperties: [{ ProductTitle: title, Images: images }] }] },
      );
    });
    return calls;
  };
  const wide = (Width: number, id: string, ImagePurpose = "SuperHeroArt") => ({ ImagePurpose, Width, Height: Math.round((Width * 9) / 16), Uri: `//store-images.s-microsoft.com/image/${id}` });
  const game = { appId: 77, name: "Jogo Bom™", heroUrl: "https://x/library_hero.jpg" };

  it("pega a de 4K e nunca uma foto de gameplay", async () => {
    const calls = store([wide(3840, "gameplay", "Screenshot"), wide(1920, "hd"), wide(3840, "boa")]);
    expect(await findArt(game)).toBe("https://store-images.s-microsoft.com/image/boa");
    expect(calls[1]).toContain("bigIds=A1&".replace("&", ""));
    store([wide(3840, "gameplay", "Screenshot")]);
    expect(await findArt(game)).toBe("");
  });
  it("sem 4K, a faixa de 3840 da Steam ganha da de 1920", async () => {
    store([wide(1920, "hd")]);
    expect(await findArt(game)).toBe("https://store-images.s-microsoft.com/image/hd");
    expect(await findArt({ ...game, heroUrl: "https://x/abc/library_hero_2x.jpg" })).toBe("");
  });
  it("outro jogo com nome parecido não serve, e loja fora do ar não vira resposta", async () => {
    store([wide(3840, "errada")], "Jogo Bom 2");
    expect(await findArt(game)).toBe("");
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    expect(await findArt(game)).toBeNull();
  });
  it("lista conferida à mão e jogos com moldura não perguntam nada", async () => {
    const calls = store([]);
    expect(await findArt({ appId: 418370, name: "x", heroUrl: null })).toMatch(/^https:\/\/image\.api\.playstation\.com\/.+\.png$/);
    expect(await findArt({ appId: 2280, name: "x", heroUrl: null })).toBe("");
    expect(calls).toEqual([]);
  });
});

describe("conquistas que dá para perder", () => {
  it("usa a lista com fonte quando o jogo não tem roteiro", () => {
    expect(roteiroFacts(1088850, "NEW_ACHIEVEMENT_56")).toMatchObject({ missable: true, sourceUrl: expect.stringContaining("powerpyx") });
    expect(roteiroFacts(1088850, "NEW_ACHIEVEMENT_1")?.missable).toBe(false);
    // A fonte não cobre o jogo inteiro: o resto continua sem resposta.
    expect(roteiroFacts(379430, "Virgin")?.missable).toBe(true);
    expect(roteiroFacts(379430, "Hunter")).toBeNull();
    expect(roteiroFacts(730, "PLAY_CS2")).toBeNull();
    expect(roteiroMissable(1088850)).toHaveLength(6);
    expect(roteiroMissable(3768760)).toEqual([]);
  });
  it("cada lista tem fonte e não repete conquista", () => {
    for (const [id, m] of PERDIVEIS) {
      expect(m.source, m.name).toMatch(/^https:/);
      expect(new Set(m.ids).size, String(id)).toBe(m.ids.length);
      expect(m.safe?.some((s) => m.ids.includes(s)) ?? false).toBe(false);
    }
  });
});
