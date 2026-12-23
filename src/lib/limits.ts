import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { env } from "./env";
import { adminClient } from "./supabase/server";

/** Código que não permite voltar ao valor original e não muda se a conta for apagada e refeita. */
const code = (value: string) => createHmac("sha256", env().local?.dir ?? env().supabaseServiceKey ?? "").update(value).digest("base64url").slice(0, 24);

/** true enquanto ainda há usos na janela. Com máximo 1, funciona como trava curta. */
export async function allow(action: string, who: string, max: number, seconds: number): Promise<boolean> {
  const { data, error } = await adminClient().rpc("hit_limit", { p_key: `${action}:${code(who)}`, p_max: max, p_seconds: seconds });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "desconhecido";
}
