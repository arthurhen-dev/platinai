"use server";

import { rm } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { localMode } from "@/lib/env";
import { forget } from "@/lib/fundos";
import { overview } from "@/lib/progress";
import type { Repo } from "@/lib/repo";
import { DEMO_COOKIE, getRepo } from "@/lib/session";
import { adminClient, userClient } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/types";

export type ActionResult = { ok: true } | { ok: false; error: string };

const appId = z.number().int().positive();
const apiName = z.string().min(1).max(200);
const uuid = z.uuid();
const ymd = z.iso.date();

/** Valida a entrada, exige sessão e devolve um erro legível em vez de derrubar a página. */
async function run<T>(schema: z.ZodType<T>, value: unknown, work: (repo: Repo, input: T) => Promise<void>): Promise<ActionResult> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) return { ok: false, error: "Não foi possível salvar. Verifique os dados informados." };
  const repo = await getRepo();
  if (!repo) return { ok: false, error: "Sessão encerrada. Abra o Platin.ai novamente." };
  try {
    await work(repo, parsed.data);
  } catch (error) {
    console.error("Falha ao salvar", error);
    const limit = error instanceof Error && error.message.startsWith("Limite");
    return { ok: false, error: limit ? error.message : "Não foi possível salvar. Tente novamente." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Escolhe a conquista que o cartão do overlay acompanha. Uma por jogo. */
export async function setFocus(input: { appId: number; apiName: string | null }) {
  return run(z.object({ appId, apiName: apiName.nullable() }), input, async (repo, i) => {
    if (i.apiName && !(await repo.achievements(i.appId)).some((a) => a.apiName === i.apiName)) throw new Error("Conquista desconhecida.");
    await repo.updateGame(i.appId, { active: i.apiName });
  });
}
export async function markCelebrated(id: number) {
  return run(appId, id, (repo, i) => repo.updateGame(i, { celebrated: true }));
}
export async function setMark(input: { appId: number; apiName: string; category?: string | null; missable?: boolean | null }) {
  return run(
    z.object({
      appId,
      apiName,
      category: z.enum(CATEGORIES).nullable().optional(),
      missable: z.boolean().nullable().optional(),
    }),
    input,
    (repo, { appId, apiName, ...patch }) => repo.setMark(appId, apiName, patch),
  );
}

export async function addSteps(input: { appId: number; apiName: string; bodies: string[] }) {
  return run(z.object({ appId, apiName, bodies: z.array(z.string().trim().min(1).max(500)).min(1).max(50) }), input, (repo, i) =>
    repo.addChecklistItems(i.appId, i.apiName, i.bodies),
  );
}
export async function updateStep(input: { id: string; done?: boolean; body?: string }) {
  return run(
    z.object({ id: uuid, done: z.boolean().optional(), body: z.string().trim().min(1).max(500).optional() }),
    input,
    (repo, { id, ...patch }) => repo.updateChecklistItem(id, patch),
  );
}
export async function removeStep(id: string) {
  return run(uuid, id, (repo, i) => repo.removeChecklistItem(i));
}

export async function addToJourney(id: number) {
  return run(appId, id, (repo, i) => repo.addToJourney(i));
}
export async function removeFromJourney(id: number) {
  return run(appId, id, (repo, i) => repo.removeFromJourney(i));
}
/** Desfaz "tirar da lista": o jogo volta com a prioridade, a data e a posição que tinha. */
export async function restoreJourney(input: { appId: number; priority: 1 | 2 | 3; targetDate: string | null; compact: boolean; order: number[] }) {
  return run(
    z.object({
      appId,
      priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      targetDate: ymd.nullable(),
      compact: z.boolean(),
      order: z.array(appId).max(500),
    }),
    input,
    async (repo, { appId, order, ...patch }) => {
      await repo.addToJourney(appId);
      await repo.updateJourney(appId, patch);
      await repo.reorderJourney(order);
    },
  );
}
export async function updateJourney(input: { appId: number; priority?: 1 | 2 | 3; targetDate?: string | null; archived?: boolean; compact?: boolean }) {
  return run(
    z.object({
      appId,
      priority: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
      targetDate: ymd.nullable().optional(),
      archived: z.boolean().optional(),
      compact: z.boolean().optional(),
    }),
    input,
    (repo, { appId, ...patch }) => repo.updateJourney(appId, patch),
  );
}
/** Minimiza ou abre vários jogos da lista de uma vez. */
export async function compactJourney(input: { ids: number[]; compact: boolean }) {
  return run(z.object({ ids: z.array(appId).max(500), compact: z.boolean() }), input, async (repo, { ids, compact }) => {
    await Promise.all(ids.map((id) => repo.updateJourney(id, { compact })));
  });
}
export async function reorderJourney(ids: number[]) {
  return run(z.array(appId).max(500), ids, (repo, i) => repo.reorderJourney(i));
}

export async function addCompletionGoal(input: { kind: "achievements" | "games"; target: number; deadline: string | null }) {
  return run(
    z.object({ kind: z.enum(["achievements", "games"]), target: z.number().int().min(1).max(1_000_000), deadline: ymd.nullable() }),
    input,
    async (repo, i) => {
      const o = overview(await repo.games());
      await repo.addCompletionGoal({ ...i, baseline: i.kind === "games" ? o.count.completed : o.unlocked });
    },
  );
}
export async function removeCompletionGoal(id: string) {
  return run(uuid, id, (repo, i) => repo.removeCompletionGoal(i));
}

export async function savePreferences(input: Record<string, unknown>) {
  return run(
    z
      .object({
        libraryView: z.enum(["grid", "list"]),
        librarySort: z.enum(["recent", "playtime", "percent_desc", "percent_asc", "name"]),
        celebrations: z.boolean(),
        autoSync: z.boolean(),
      })
      .partial(),
    input,
    (repo, i) => repo.savePreferences(i),
  );
}
/** Sem jogo, apaga todas as conversas; no overlay, só a do jogo aberto. */

/** Encerra a sessão em todos os aparelhos, inclusive neste. */
export async function leaveEverywhere(): Promise<ActionResult> {
  const { error } = await (await userClient()).auth.signOut({ scope: "global" });
  return error ? { ok: false, error: "Não foi possível sair dos outros aparelhos. Tente novamente." } : { ok: true };
}

/** Apaga a conta e todos os dados ligados a ela. A conta Steam não é afetada. */
export async function deleteAccount(confirmation: string): Promise<ActionResult> {
  if (confirmation !== "EXCLUIR") return { ok: false, error: "Digite EXCLUIR para confirmar." };
  const repo = await getRepo();
  if (!repo) return { ok: false, error: "Sessão encerrada. Abra o Platin.ai novamente." };
  if (repo.mode === "steam") {
    const { id } = await repo.profile();
    const local = localMode();
    if (local) {
      const db = adminClient();
      const { error } = await db.from("profiles").delete().eq("id", id);
      const { error: again } = error ? { error } : await db.from("profiles").insert({ id });
      if (again) return { ok: false, error: "Não foi possível excluir os dados. Tente novamente." };
      // A lista lida da página da Steam no login fica em um arquivo ao lado do banco.
      await rm(path.join(local.dir, "biblioteca.json"), { force: true }).catch(() => {});
      await forget(local.dir).catch(() => {});
      return { ok: true };
    }
    const { error } = await adminClient().auth.admin.deleteUser(id);
    if (error) return { ok: false, error: "Não foi possível excluir a conta. Tente novamente." };
    await (await userClient()).auth.signOut({ scope: "local" });
  }
  (await cookies()).delete(DEMO_COOKIE);
  return { ok: true };
}
