import "server-only";
import { CATALOG_NAMES } from "./catalog";
import { enrich, type RawAchievement } from "./classify";
import { findArt } from "./arte";
import { knownCover } from "./capa";
import { getRarity, getSchema, getStore } from "./steam/api";
import { roteiroFacts, withHow } from "./roteiros";
import { adminClient } from "./supabase/server";
import { inPortuguese } from "./traducao";
import type { Achievement, Game } from "./types";

const WEEK = 7 * 86_400_000;

/**
 * Traz para o catálogo um jogo que não está na biblioteca de quem pediu.
 * Devolve null quando a Steam não conhece o app e "limit" quando não pode consultar agora.
 */
export async function openCatalogGame(appId: number, mayFetch: () => Promise<boolean>): Promise<{ game: Game; achievements: Achievement[] } | null | "limit"> {
  const db = adminClient();
  const read = async () => (await db.from("games").select("*").eq("app_id", appId).maybeSingle()).data;
  let row = await read();
  if (!row?.schema_synced_at || row.wide_url === null || Date.now() - Date.parse(row.schema_synced_at) > WEEK) {
    if (await mayFetch()) {
      const art = (await getStore([appId]).catch(() => []))[0];
      const name = art?.name ?? row?.name ?? CATALOG_NAMES.get(appId);
      if (!name) return null;
      const schema = await getSchema(appId);
      const covers = art && { cover_url: art.cover_url, header_url: art.header_url, hero_url: art.hero_url, tags: art.tags, art_synced_at: new Date().toISOString() };
      const backdrop = row?.wide_url == null ? findArt({ appId, name, heroUrl: art?.hero_url ?? row?.hero_url ?? null }) : null;
      await db.from("games").upsert({ app_id: appId, name, ...covers });
      const { error } = await db.rpc("save_schema", { p_app: appId, p_items: schema });
      if (error) throw new Error(error.message);
      const rarity = schema.length ? await getRarity(appId).catch(() => []) : [];
      if (rarity.length) await db.rpc("save_rarity", { p_app: appId, p_items: rarity });
      if (backdrop) {
        // A página espera pouco pela arte. Se ela demorar, fica guardada para a próxima vez.
        const saved = backdrop.then(async (wide_url) => {
          if (wide_url !== null) await db.from("games").update({ wide_url }).eq("app_id", appId);
        });
        await Promise.race([saved, new Promise((done) => setTimeout(done, 2500))]);
      }
      row = await read();
    } else if (!row) return "limit";
  }
  if (!row) return null;
  const { data } = await db.from("achievements").select("*").eq("app_id", appId).order("position").order("api_name").limit(1000);
  const list = (data ?? []).map((r) =>
    enrich(
      {
        appId,
        apiName: r.api_name,
        name: r.display_name,
        description: r.description,
        hidden: r.hidden,
        iconUrl: r.icon_url,
        iconGrayUrl: r.icon_gray_url,
        percent: r.global_percent === null ? null : Number(r.global_percent),
        position: r.position,
      } satisfies RawAchievement,
      undefined,
      undefined,
      roteiroFacts(appId, r.api_name),
    ),
  );
  const achievements = withHow(inPortuguese(appId, list, data ?? []));
  return {
    achievements,
    game: {
      appId,
      name: row.name,
      coverUrl: row.cover_url ?? knownCover(appId),
      headerUrl: row.header_url,
      heroUrl: row.hero_url,
      wideUrl: row.wide_url,
      tags: row.tags,
      playtimeMinutes: 0,
      playtime2Weeks: 0,
      lastPlayedAt: null,
      achStatus: achievements.length ? "ok" : "none",
      unlocked: 0,
      total: achievements.length,
      completedAt: null,
      celebratedAt: null,
      favorite: false,
      pinned: false,
      activeApiName: null,
    },
  };
}
