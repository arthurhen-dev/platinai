import "server-only";
import webpush, { WebPushError } from "web-push";
import { env } from "./env";
import { achievementHref, gameHref } from "./links";
import { adminClient } from "./supabase/server";

/** O endereço vem do navegador da pessoa: só aceita os serviços de envio conhecidos. */
const SERVICES = /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
export function validEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && SERVICES.test(url.hostname);
  } catch {
    return false;
  }
}

export interface FreshUnlock {
  api_name: string;
  name: string;
  icon_url: string | null;
}
export interface PushMessage {
  title: string;
  body: string;
  icon: string | null;
  url: string;
  tag: string;
}

/** Uma notificação por conquista; muitas de uma vez viram um resumo. */
export function unlockMessages(game: { appId: number; name: string; unlocked: number; total: number }, fresh: FreshUnlock[]): PushMessage[] {
  const progress = `${game.unlocked} de ${game.total}`;
  const messages: PushMessage[] =
    fresh.length > 3
      ? [
          {
            title: `${fresh.length} conquistas desbloqueadas`,
            body: `${game.name}, ${progress}: ${fresh.map((f) => f.name).join(", ")}`.slice(0, 240),
            icon: fresh.at(-1)!.icon_url,
            url: gameHref(game.appId),
            tag: `${game.appId}/${fresh.at(-1)!.api_name}`,
          },
        ]
      : fresh.map((f) => ({
          title: `Conquista desbloqueada: ${f.name}`,
          body: `${game.name}, ${progress}`,
          icon: f.icon_url,
          url: achievementHref(game.appId, f.api_name),
          tag: `${game.appId}/${f.api_name}`,
        }));
  if (fresh.length && game.unlocked === game.total) {
    messages.push({ title: `100% em ${game.name}`, body: `Todas as ${game.total} conquistas desbloqueadas.`, icon: null, url: gameHref(game.appId), tag: `${game.appId}/100` });
  }
  return messages;
}

/** Envia para todos os aparelhos da pessoa. Nunca derruba quem chamou: aviso é um extra. */
export async function sendPush(userId: string, messages: PushMessage[]): Promise<number> {
  const { vapid, contactEmail, appUrl } = env();
  if (!vapid || messages.length === 0) return 0;
  let sent = 0;
  try {
    const db = adminClient();
    const { data } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId).limit(20);
    const subject = contactEmail ? `mailto:${contactEmail}` : appUrl.startsWith("https://") ? appUrl : "mailto:contato@localhost";
    for (const s of data ?? []) {
      for (const message of messages) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), {
            vapidDetails: { subject, ...vapid },
            TTL: 3600,
            urgency: "high",
            timeout: 8000,
          });
          sent++;
        } catch (error) {
          const status = error instanceof WebPushError ? error.statusCode : 0;
          // 404 e 410: a pessoa desinstalou o app ou tirou a permissão.
          if (status === 404 || status === 410) {
            await db.from("push_subscriptions").delete().eq("id", s.id);
            break;
          }
          console.error("Falha ao enviar aviso", status || error);
        }
      }
    }
  } catch (error) {
    console.error("Falha ao preparar avisos", error);
  }
  return sent;
}
