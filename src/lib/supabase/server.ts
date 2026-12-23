import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env, localMode } from "../env";
import { localFetch } from "../local/rest";

function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

/**
 * Durante a renderização, o React devolve a mesma resposta para buscas iguais. Com banco de dados isso esconde
 * o que acabou de ser gravado, então cada consulta leva um sinal próprio, a forma documentada de desligar isso.
 */
const freshFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store", signal: init?.signal ?? new AbortController().signal });

/** O mesmo cliente, com as consultas respondidas pelo banco deste PC. */
const localClient = (dir: string) =>
  createClient("http://localhost", "local", { global: { fetch: localFetch(dir) }, auth: { persistSession: false, autoRefreshToken: false } });

/** Cliente com a sessão do usuário: tudo passa pelas políticas de RLS. */
export async function userClient() {
  const local = localMode();
  if (local) return localClient(local.dir);
  const store = await cookies();
  const e = env();
  return createServerClient(required(e.supabaseUrl, "SUPABASE_URL"), required(e.supabaseAnonKey, "SUPABASE_ANON_KEY"), {
    global: { fetch: freshFetch },
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: e.appUrl.startsWith("https://"), path: "/" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components não gravam cookies; o proxy.ts cuida da renovação.
        }
      },
    },
  });
}

/** Cliente administrativo: ignora RLS. Use apenas em login, sincronização e guias. */
export function adminClient() {
  const local = localMode();
  if (local) return localClient(local.dir);
  const e = env();
  return createClient(required(e.supabaseUrl, "SUPABASE_URL"), required(e.supabaseServiceKey, "SUPABASE_SERVICE_ROLE_KEY"), {
    global: { fetch: freshFetch },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export type Admin = ReturnType<typeof adminClient>;
