import "server-only";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { localMode } from "../env";

export const LOCAL_COOKIE = "platin_local";

/** Só entra quem tem o segredo desta abertura do programa: outra página aberta no navegador do PC não tem. */
export function validSecret(value: string | undefined): boolean {
  const secret = localMode()?.secret;
  if (!secret || !value) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const isLocalSession = async () => validSecret((await cookies()).get(LOCAL_COOKIE)?.value);
