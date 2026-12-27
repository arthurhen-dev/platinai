import "server-only";
import { adminClient } from "../supabase/server";

/** O jogo aberto agora. O próprio programa registra a sessão a cada meio minuto enquanto ele roda. */
export async function openNow(userId: string): Promise<number | null> {
  const { data } = await adminClient().from("play_sessions").select("app_id").eq("user_id", userId).eq("source", "live").gt("ended_at", new Date(Date.now() - 75_000).toISOString()).order("ended_at", { ascending: false }).limit(1);
  return (data?.[0]?.app_id as number | undefined) ?? null;
}
