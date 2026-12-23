import { env, steamReady } from "@/lib/env";
import { userClient } from "@/lib/supabase/server";

const TYPES = ["signup", "email", "recovery", "magiclink"] as const;

/** Destino dos links enviados por e-mail: confirmação de cadastro e nova senha. */
export async function GET(request: Request) {
  const { appUrl } = env();
  const go = (path: string) =>
    new Response(null, { status: 303, headers: { location: `${appUrl}${path}`, "cache-control": "private, no-store", "referrer-policy": "no-referrer" } });
  if (!steamReady()) return go("/?erro=config");
  const query = new URL(request.url).searchParams;
  const reset = query.get("proximo") === "nova-senha";
  const next = reset ? "/nova-senha" : "/conectar";
  const failed = reset ? "/esqueci-senha?erro=link" : "/entrar?erro=link";
  if (query.get("error")) return go(failed);

  const db = await userClient();
  const hash = query.get("token_hash");
  const type = TYPES.find((t) => t === query.get("type"));
  if (hash && type) {
    const { error } = await db.auth.verifyOtp({ token_hash: hash, type });
    return go(error ? failed : next);
  }
  const code = query.get("code");
  if (!code) return go(failed);
  const { error } = await db.auth.exchangeCodeForSession(code);
  if (!error) return go(next);
  // Link aberto em outro navegador: o e-mail já foi confirmado, mas a sessão só abre onde o cadastro começou.
  return go(reset ? failed : "/entrar?aviso=confirmado");
}
