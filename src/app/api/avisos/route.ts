import { z } from "zod";
import { fail, sameOrigin } from "@/lib/http";
import { allow } from "@/lib/limits";
import { sendPush, validEndpoint } from "@/lib/push";
import { getRepo } from "@/lib/session";
import { adminClient } from "@/lib/supabase/server";

const base64url = (max: number) => z.string().regex(/^[\w-]+=*$/).max(max);
const subscription = z.object({
  endpoint: z.string().max(1000).refine(validEndpoint),
  keys: z.object({ p256dh: base64url(200), auth: base64url(100) }),
});

async function owner(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const repo = await getRepo();
  if (!repo) return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  if (repo.mode === "demo") return fail(409, "A demonstração não envia notificações.");
  const { id } = await repo.profile();
  if (!(await allow("avisos", id, 20, 600))) return fail(429, "Muitas tentativas. Aguarde alguns minutos.");
  return id;
}

/** Liga os avisos neste aparelho e envia um de teste. */
export async function POST(request: Request) {
  const id = await owner(request);
  if (id instanceof Response) return id;
  const parsed = subscription.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "O serviço de notificação deste navegador não é compatível.");
  const { endpoint, keys } = parsed.data;
  // O mesmo aparelho pode trocar de conta: o endereço passa para a conta atual.
  const { error } = await adminClient().from("push_subscriptions").upsert({ user_id: id, endpoint, ...keys }, { onConflict: "endpoint" });
  if (error) return fail(500, "Não foi possível ativar as notificações.");
  const sent = await sendPush(id, [{ title: "Notificações ativadas", body: "Você receberá uma notificação a cada conquista.", icon: null, url: "/painel", tag: "teste" }]);
  return sent > 0 ? Response.json({ ok: true }) : fail(502, "A notificação de teste não foi enviada. Tente novamente.");
}

export async function DELETE(request: Request) {
  const id = await owner(request);
  if (id instanceof Response) return id;
  const parsed = z.object({ endpoint: z.string().max(1000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "Solicitação inválida.");
  await adminClient().from("push_subscriptions").delete().eq("user_id", id).eq("endpoint", parsed.data.endpoint);
  return Response.json({ ok: true });
}
