import { cookies } from "next/headers";
import { demoAllowed } from "@/lib/env";
import { fail, sameOrigin } from "@/lib/http";
import { DEMO_COOKIE } from "@/lib/session";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  if (!demoAllowed()) return fail(404, "Não encontrado.");
  (await cookies()).set(DEMO_COOKIE, crypto.randomUUID(), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 6 * 3600 });
  return Response.json({ ok: true });
}
