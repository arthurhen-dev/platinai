import "server-only";
import { adminClient, userClient } from "../supabase/server";
import { localMode } from "../env";
import { getPlayer } from "./api";

/** Nome e foto são um extra: se a Steam demorar, o login segue e a sincronização completa depois. */
async function details(steamId: string) {
  // No programa de PC, a primeira leitura começa logo depois do login e já traz os dois.
  if (localMode()) return {};
  const player = await Promise.race([getPlayer(steamId).catch(() => null), new Promise<null>((done) => setTimeout(done, 4000, null))]);
  return player ? { persona_name: player.name, avatar_url: player.avatarUrl, profile_public: player.isPublic } : {};
}

/** Liga um steamId já verificado à conta aberta. Uma conta Steam só pode estar em uma conta do Platin.aí. */
export async function linkSteam(userId: string, steamId: string): Promise<"ok" | "taken" | "other"> {
  const { data, error } = await adminClient()
    .from("profiles")
    .update({ steam_id: steamId, steam_linked_at: new Date().toISOString(), ...(await details(steamId)) })
    .eq("id", userId)
    .is("steam_id", null)
    .select("id");
  if (error?.code === "23505") return "taken";
  if (error) throw new Error(error.message);
  if (data.length) return "ok";
  const { data: mine } = await adminClient().from("profiles").select("steam_id").eq("id", userId).maybeSingle();
  return mine?.steam_id === steamId ? "ok" : "other";
}

/** Atalho para quem já ligou a Steam antes: abre a sessão da conta dona daquele steamId. */
export async function signInWithSteam(steamId: string): Promise<"ok" | "unknown"> {
  const admin = adminClient();
  const { data: profile, error } = await admin.from("profiles").select("id").eq("steam_id", steamId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!profile) return "unknown";
  await admin
    .from("profiles")
    .update({ ...(await details(steamId)), last_login_at: new Date().toISOString() })
    .eq("id", profile.id);

  const { data: found, error: userError } = await admin.auth.admin.getUserById(profile.id);
  if (userError || !found.user.email) throw userError ?? new Error("Usuário sem e-mail.");
  // generateLink não envia e-mail: só devolve um código de uso único, trocado aqui mesmo por uma sessão.
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email: found.user.email });
  if (linkError) throw linkError;
  const db = await userClient();
  const { error: otpError } = await db.auth.verifyOtp({ type: "email", token_hash: link.properties.hashed_token });
  if (otpError) throw otpError;
  return "ok";
}
