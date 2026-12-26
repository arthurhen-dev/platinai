import { findPoster } from "@/lib/arte";
import { knownCover } from "@/lib/capa";
import { CATALOG_NAMES } from "@/lib/catalog";
import { localMode } from "@/lib/env";
import { fail, sameOrigin } from "@/lib/http";
import { allow } from "@/lib/limits";
import { getRepo } from "@/lib/session";
import { getStore } from "@/lib/steam/api";
import { adminClient } from "@/lib/supabase/server";

const MAX = 60;

/** Capas cujo endereço guardado ou padrão parou de funcionar: pergunta à Steam o de agora e guarda. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Origem não permitida.");
  const repo = await getRepo();
  if (!repo || repo.mode === "demo") return fail(401, "Sessão encerrada. Abra o Platin.ai novamente.");
  const body = (await request.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids.filter((n): n is number => Number.isInteger(n) && n > 0 && n < 2 ** 31))].slice(0, MAX) : [];
  if (!ids.length) return fail(400, "Jogos inválidos.");
  if (localMode() === null && !(await allow("capas", (await repo.profile()).id, 120, 600))) return fail(429, "Muitas solicitações. Aguarde um momento.");

  // Sem resposta da Steam, ainda valem a capa conferida e a da loja da Microsoft.
  const found = await getStore(ids).catch(() => []);
  const db = adminClient();
  const art_synced_at = new Date().toISOString();
  const games = await Promise.all(
    ids.map(async (id) => {
      const art = found.find((a) => a.app_id === id);
      const name = art?.name ?? CATALOG_NAMES.get(id);
      const known = [art?.cover_url, knownCover(id)].filter((u): u is string => Boolean(u));
      const other = known.length || !name ? null : await findPoster(name);
      const cover = known[0] ?? other;
      if (art && name) {
        await db.from("games").upsert({ app_id: id, name, cover_url: cover, header_url: art.header_url, hero_url: art.hero_url, tags: art.tags, art_synced_at });
      }
      return [id, { covers: [...new Set(cover ? [cover, ...known] : [])], header: art?.header_url ?? null, wide: art?.wide_cover ?? null, hero: art?.hero_url ?? null }] as const;
    }),
  );
  return Response.json(Object.fromEntries(games));
}
