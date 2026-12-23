import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env, localMode, steamReady } from "@/lib/env";
import { linked, getRepo, STATE_COOKIE } from "@/lib/session";
import { loginUrl } from "@/lib/steam/openid";

/** Com sessão aberta, liga a Steam à conta. Sem sessão, entra na conta que já tem essa Steam. */
export async function GET(request: Request) {
  // O overlay do PC volta para o próprio painel depois do login.
  const overlay = new URL(request.url).searchParams.get("destino") === "overlay";
  if (!steamReady()) redirect("/?erro=config");
  const repo = await getRepo();
  // No programa de PC, repetir o login traz a lista completa de jogos outra vez.
  const again = localMode() !== null && new URL(request.url).searchParams.get("lista") === "1";
  if (localMode() && !repo) redirect("/");
  if (repo && !again && (await linked(repo))) redirect(overlay ? "/overlay" : "/painel");
  const { appUrl } = env();
  const state = crypto.randomUUID();
  (await cookies()).set(STATE_COOKIE, `${state}.${overlay ? "overlay" : "app"}.${repo ? "ligar" : "entrar"}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: appUrl.startsWith("https://"),
    maxAge: 600,
    path: "/api/auth/steam",
  });
  redirect(loginUrl(appUrl, `${appUrl}/api/auth/steam/callback?state=${state}`));
}
