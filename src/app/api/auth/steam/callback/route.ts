import { cookies } from "next/headers";
import { env, localMode, steamReady } from "@/lib/env";
import { allow, clientIp } from "@/lib/limits";
import { linkSteam, signInWithSteam } from "@/lib/steam/login";
import { getRepo, linked, STATE_COOKIE } from "@/lib/session";
import { verifyLogin } from "@/lib/steam/openid";

export async function GET(request: Request) {
  const { appUrl } = env();
  const go = (path: string) =>
    new Response(null, { status: 303, headers: { location: `${appUrl}${path}`, "cache-control": "private, no-store" } });
  if (!steamReady()) return go("/?erro=config");

  const store = await cookies();
  const [state, target, intent] = (store.get(STATE_COOKIE)?.value ?? "").split(".");
  store.delete({ name: STATE_COOKIE, path: "/api/auth/steam" });
  const overlay = target === "overlay";
  // Repetir o login começa em Configurações. No primeiro, o aviso aparece na tela de conectar.
  const mine = localMode() !== null ? await getRepo() : null;
  const again = mine !== null && (await linked(mine));
  const back = overlay ? "/overlay/entrar" : intent === "ligar" ? (again ? "/configuracoes" : "/conectar") : "/entrar";

  const query = new URL(request.url).searchParams;
  // O state prende a resposta ao navegador que iniciou o login.
  if (!state || query.get("state") !== state) return go(`${back}?erro=expirado`);
  if (!(await allow("login-steam", await clientIp(), 20, 600))) return go(`${back}?erro=muitas`);

  const result = await verifyLogin(query, `${appUrl}/api/auth/steam/callback?state=${state}`);
  if (!result.ok) return go(`${back}?erro=${{ cancelled: "cancelado", invalid: "invalido", unreachable: "steam" }[result.reason]}`);

  try {
    if (intent === "ligar") {
      const repo = await getRepo();
      if (!repo || repo.mode === "demo") return go("/entrar?erro=expirado");
      const linkedTo = await linkSteam((await repo.profile()).id, result.steamId);
      if (linkedTo !== "ok") return go(`${back}?erro=${linkedTo === "taken" ? "ocupada" : "outra"}`);
    } else if ((await signInWithSteam(result.steamId)) === "unknown") {
      // A conta do Platin.ai vem primeiro: é ela que guarda o progresso.
      return go(overlay ? "/overlay/entrar?erro=semconta" : "/criar-conta?aviso=steam");
    }
  } catch (error) {
    console.error("Falha ao abrir a sessão com a Steam", error);
    return go(`${back}?erro=sessao`);
  }
  // Na primeira conexão pelo programa, o Início ensina o atalho do overlay.
  return go(overlay ? "/overlay?entrou=1" : mine && !again ? "/painel?conectada=1" : "/painel");
}
