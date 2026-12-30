import { describe, expect, it } from "vitest";
import { completeStep, getFocus } from "@/lib/focus";
import type { Repo } from "@/lib/repo";
import type { ChecklistItem } from "@/lib/types";

/** Banco mínimo: um jogo, uma conquista e os passos guardados. */
function fake(items: ChecklistItem[], steps: string[]) {
  const repo = {
    game: async () => ({ appId: 1, name: "Jogo", unlocked: 0, total: 1, activeApiName: "A" }),
    achievements: async () => [{ apiName: "A", name: "A", unlocked: false, missable: false, percent: 1, position: 0, category: "story" }],
    platinumGuide: async () => null,
    guide: async () => ({ steps }),
    checklist: async () => [...items],
    addChecklistItems: async (_g: number, _a: string, bodies: string[]) => {
      for (const body of bodies) items.push({ id: `n${items.length}`, body, done: false, position: items.length });
    },
    updateChecklistItem: async (id: string, patch: { done?: boolean }) => {
      Object.assign(items.find((i) => i.id === id)!, patch);
    },
  };
  return repo as unknown as Repo;
}

describe("passo da conquista fixada", () => {
  it("ignora os passos escritos pela pessoa e segue o roteiro", async () => {
    const items: ChecklistItem[] = [{ id: "meu", body: "Meu passo", done: false, position: 0 }];
    const repo = fake(items, ["Um", "Dois"]);
    expect((await getFocus(repo, 1))?.step).toEqual({ body: "Um", index: 0, total: 2 });
    expect(await completeStep(repo, 1)).toBe("Um");
    expect((await getFocus(repo, 1))?.step).toEqual({ body: "Dois", index: 1, total: 2 });
    expect(await completeStep(repo, 1)).toBe("Dois");
    expect((await getFocus(repo, 1))?.finished).toBe(true);
    expect(await completeStep(repo, 1)).toBeNull();
    // O que a pessoa escreveu continua guardado.
    expect(items.find((i) => i.id === "meu")?.done).toBe(false);
  });
  it("sem roteiro, passos antigos não aparecem no cartão", async () => {
    const repo = fake([{ id: "meu", body: "Meu passo", done: false, position: 0 }], []);
    expect(await getFocus(repo, 1)).toMatchObject({ step: null, finished: false });
  });
});
