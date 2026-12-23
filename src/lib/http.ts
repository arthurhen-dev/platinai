import "server-only";
import { timingSafeEqual } from "node:crypto";
import { env } from "./env";

export const fail = (status: number, error: string, code?: string) => Response.json({ error, code }, { status });

/** Rotas que alteram dados só aceitam chamadas feitas pelo próprio site. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(env().appUrl).origin;
}

/** Rotas agendadas exigem "Authorization: Bearer CRON_SECRET". Sem segredo configurado, ficam fechadas. */
export function fromCron(request: Request): boolean {
  const secret = env().cronSecret;
  const sent = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && sent.length === expected.length && timingSafeEqual(sent, expected);
}
