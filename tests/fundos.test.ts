import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { savedScene, screenFor, sharp, stamp } from "@/lib/cena";
import { background, FOLDER, forget, saveMore } from "@/lib/fundos";

const MS = "https://store-images.s-microsoft.com/image/apps.1.2.3";
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("imagem")]);
let next = 1000;
const game = (extra: Partial<{ wideUrl: string | null; heroUrl: string | null }> = {}) => ({ appId: next++, wideUrl: MS, heroUrl: null, ...extra });

describe("fundos guardados no PC", () => {
  let root = "";
  let calls: string[] = [];
  const store = (answer: (url: string) => Response | Promise<Response>) => vi.stubGlobal("fetch", async (url: string) => (calls.push(url), answer(url)));
  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "fundos-"));
    calls = [];
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    await rm(root, { recursive: true, force: true });
  });
  const files = () => readdir(path.join(root, FOLDER)).catch(() => []);

  it("pede uma imagem do tamanho da tela", () => {
    expect([1366, 1920, 2560, 3440, 3840, 5120].map(screenFor)).toEqual([1920, 1920, 2560, 3840, 3840, 3840]);
    // Escala do Windows em 125% arredonda para mais.
    expect(screenFor(2561)).toBe(2560);
    expect(sharp(MS, 1920)).toContain("w=1920&h=1080");
    expect(sharp(MS, 2560)).toContain("w=2560&h=1440");
    // A PlayStation não tem 2560: vale a de cima, nunca a de baixo.
    expect(sharp("https://image.api.playstation.com/x.png", 2560)).toContain("w=3840");
    expect(sharp("https://a.steamstatic.com/library_hero_2x.jpg", 1920)).toBe("https://a.steamstatic.com/library_hero_2x.jpg");
  });

  it("baixa uma vez só, mesmo com dois pedidos juntos, e depois abre do disco", async () => {
    store(() => new Response(JPG));
    const g = game();
    const [a, b] = await Promise.all([background(root, g, 2560), background(root, g, 2560)]);
    expect([a, b]).toEqual([JPG, JPG]);
    store(() => Promise.reject(new Error("sem internet")));
    expect(await background(root, g, 2560)).toEqual(JPG);
    expect(calls).toHaveLength(1);
    expect(await files()).toEqual([`${g.appId}-2560-${stamp(g)}`]);
  });

  it("não troca a melhor por uma pior quando a internet falha, só quando a melhor não existe", async () => {
    store((url) => (url.includes("microsoft") ? new Response(null, { status: 503 }) : new Response(JPG)));
    const g = game();
    expect(await background(root, g, 2560)).toBe("depois");
    expect(await files()).toEqual([]);
    store((url) => (url.includes("microsoft") ? new Response(null, { status: 404 }) : new Response(JPG)));
    expect(await background(root, g, 2560)).toEqual(JPG);
  });

  it("recusa o que não é imagem e não insiste em jogo sem nenhuma", async () => {
    store(() => new Response("<html>erro</html>"));
    const g = game();
    expect(await background(root, g, 2560)).toBe("sem");
    const asked = calls.length;
    expect(await background(root, g, 2560)).toBe("sem");
    expect(calls).toHaveLength(asked);
    expect(await saveMore(root, [g], 2560, 3)).toEqual({ left: 0, wait: false });
  });

  it("guarda a biblioteca aos poucos e apaga o que não é mais dela", async () => {
    store(() => new Response(JPG));
    const list = Array.from({ length: 5 }, () => game());
    expect(await saveMore(root, list, 2560, 3)).toEqual({ left: 2, wait: false });
    expect(await saveMore(root, list, 2560, 3)).toEqual({ left: 0, wait: false });
    // A arte de um mudou e outro saiu da biblioteca.
    const now = [{ ...list[0], wideUrl: `${MS}.nova` }, ...list.slice(1, 4)];
    await saveMore(root, now, 2560, 3);
    await saveMore(root, now, 2560, 3);
    expect((await files()).sort()).toEqual(now.map((g) => `${g.appId}-2560-${stamp(g)}`).sort());
    expect(savedScene(now[0], 2560)).not.toBe(savedScene(list[0], 2560));
  });

  it("sem internet, espera em vez de percorrer a lista inteira", async () => {
    store(() => Promise.reject(new Error("sem internet")));
    expect(await saveMore(root, [game(), game(), game(), game()], 2560, 3)).toEqual({ left: 4, wait: true });
    expect(calls).toHaveLength(3);
  });

  it("um jogo que a loja não entrega não segura a fila dos outros", async () => {
    const bad = `${MS}.fora`;
    store((url) => (url.includes(".fora") ? new Response(null, { status: 503 }) : new Response(JPG)));
    const list = [game({ wideUrl: bad }), game(), game({ wideUrl: bad }), game(), game(), game()];
    expect(await saveMore(root, list, 2560, 3)).toEqual({ left: 5, wait: false });
    expect(await saveMore(root, list, 2560, 3)).toEqual({ left: 2, wait: false });
    expect(await files()).toHaveLength(4);
    expect(await saveMore(root, list, 2560, 3)).toEqual({ left: 2, wait: true });
  });

  it("disco cheio: mostra a imagem e para de guardar", async () => {
    store(() => new Response(JPG));
    await writeFile(path.join(root, FOLDER), "um arquivo no lugar da pasta");
    const g = game();
    expect(await background(root, g, 2560)).toEqual(JPG);
    expect(await saveMore(root, [game(), game()], 2560, 3)).toEqual({ left: 0, wait: false });
    expect(await readFile(path.join(root, FOLDER), "utf8")).toContain("um arquivo");
  });

  it("some tudo ao excluir os dados", async () => {
    store(() => new Response(JPG));
    await background(root, game(), 1920);
    await forget(root);
    expect(await files()).toEqual([]);
  });
});
