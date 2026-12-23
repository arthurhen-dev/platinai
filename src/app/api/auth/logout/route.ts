import { cookies } from "next/headers";
import { steamReady } from "@/lib/env";
import { fail, sameOrigin } from "@/lib/http";
import { DEMO_COOKIE } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  (await cookies()).delete(DEMO_COOKIE);
  if (steamReady()) await (await userClient()).auth.signOut({ scope: "local" });
  return Response.json({ ok: true });
}
