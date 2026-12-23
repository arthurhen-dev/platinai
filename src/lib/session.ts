import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { demoAllowed, localMode, steamReady } from "./env";
import { isLocalSession } from "./local/session";
import { LOCAL_USER } from "./local/db";
import type { Repo } from "./repo";
import { DemoRepo } from "./repo/demo";
import { SupabaseRepo, toProfile } from "./repo/supabase";
import { adminClient, userClient } from "./supabase/server";

export const DEMO_COOKIE = "platify_demo";
export const STATE_COOKIE = "platify_login";

/** Sessão atual, com ou sem Steam ligada. A demonstração só existe com DEMO=on em um servidor sem configuração. */
export const getRepo = cache(async (): Promise<Repo | null> => {
  if (!steamReady()) {
    if (!demoAllowed()) return null;
    const sid = (await cookies()).get(DEMO_COOKIE)?.value;
    return sid && /^[0-9a-f-]{36}$/.test(sid) ? new DemoRepo(sid) : null;
  }
  if (localMode()) {
    if (!(await isLocalSession())) return null;
    const db = adminClient();
    const { data, error } = await db.from("profiles").select("*").eq("id", LOCAL_USER).single();
    if (error) throw new Error(`Não foi possível carregar o perfil: ${error.message}`);
    return new SupabaseRepo(db, toProfile(data, null));
  }
  const db = await userClient();
  const { data } = await db.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return null;
  const email = typeof data.claims.email === "string" ? data.claims.email : null;
  const read = () => db.from("profiles").select("*").eq("id", uid).maybeSingle();
  let { data: row, error } = await read();
  if (!row && !error) {
    // Primeiro acesso depois de confirmar o e-mail. Se a conta foi excluída, a chave estrangeira recusa.
    const { error: createError } = await adminClient().from("profiles").upsert({ id: uid }, { onConflict: "id", ignoreDuplicates: true });
    if (createError) return null;
    ({ data: row, error } = await read());
  }
  if (error) throw new Error(`Não foi possível carregar o perfil: ${error.message}`);
  return row ? new SupabaseRepo(db, toProfile(row, email)) : null;
});

/** Conta com a Steam já ligada, exigida pelas telas do app. */
export const linked = async (repo: Repo) => repo.mode === "demo" || Boolean((await repo.profile()).steamId);

export async function requireRepo(): Promise<Repo> {
  const repo = await getRepo();
  if (!repo) redirect("/");
  if (!(await linked(repo))) redirect("/conectar");
  return repo;
}
