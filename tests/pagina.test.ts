import { afterEach, describe, expect, it, vi } from "vitest";
import { publicUnlocks } from "@/lib/steam/local";
import { readPublicPage } from "@/lib/steam/pagina";

const ME = "76561198000000001";
const NAMES = ["PORTAL_GET_PORTALGUNS", "PORTAL_KILL_COMPANIONCUBE", "PORTAL_ESCAPE_TESTCHAMBERS"];
/** Mesmo formato da página /achievements/<número> da Steam, conferida em 29/12/2026. */
const fresh = (achievements: object, { hash = 324021597, visible = 3 } = {}) => {
  const q = (queryKey: unknown[], data: unknown) => ({ queryKey, state: { status: "success", data } });
  const queries = [
    q(["AOWarningCookie"], null),
    q(["achievements", 400, "user_achievements", ME], { appid: 400, steamid: ME, achievements, groups: {}, schema_hash: hash }),
    q(["achievements", 400, "schema_v2"], { appid: 400, groups: [{ id: 2, name: "Um jogador", achievements: NAMES.slice(0, 2).map((api_name, internal_key) => ({ internal_key, api_name })) }, { id: 1, name: "Cooperativo", achievements: [{ internal_key: 2, api_name: NAMES[2] }] }] }),
    q(["PlayerLinkDetails", ME], { public_data: { visibility_state: visible } }),
  ];
  return `<!DOCTYPE html><html><body><script type="application/json" id="valve-ssr-data" nonce="x">${JSON.stringify({ renderContext: { queryData: JSON.stringify({ mutations: [], queries }) } })}</script></body></html>`;
};
const old = (inside: string, state = "public") => `<?xml version="1.0"?><playerstats><privacyState>${state}</privacyState>${inside}</playerstats>`;
const DONE = { "0": { internal_key: 0, unlocked: true, unlock_time: 1353779810 }, "1": { internal_key: 1, unlocked: false, unlock_time: 0 }, "2": { internal_key: 2, unlocked: true, unlock_time: 0 } };

describe("página pública de conquistas", () => {
  it("lê o formato novo, com grupos, e só o que foi desbloqueado", () => {
    expect(readPublicPage(fresh(DONE))).toEqual({ status: "ok", blank: false, unlocks: [{ apiName: NAMES[0], at: 1353779810 }, { apiName: NAMES[2], at: 0 }] });
  });
  it("continua lendo o XML", () => {
    const xml = old('<achievements><achievement closed="1"><apiname><![CDATA[portal_get_portalguns]]></apiname><unlockTimestamp>1353779810</unlockTimestamp></achievement><achievement closed="0"><apiname><![CDATA[portal_kill_companioncube]]></apiname></achievement></achievements>');
    expect(readPublicPage(xml)).toEqual({ status: "ok", blank: false, unlocks: [{ apiName: "portal_get_portalguns", at: 1353779810 }] });
  });
  it("separa perfil privado de falha", () => {
    expect(readPublicPage(old("", "friendsonly")).status).toBe("private");
    expect(readPublicPage(fresh({}, { hash: 0, visible: 1 })).status).toBe("private");
    expect(readPublicPage(fresh({}, { hash: 0 }))).toEqual({ status: "ok", blank: true, unlocks: [] });
    for (const page of ["", "<html><title>Steam Community :: Error</title></html>", '<script id="valve-ssr-data">{quebrado</script>']) expect(readPublicPage(page).status).toBe("unknown");
  });
});

describe("leitura sem chave", () => {
  afterEach(() => vi.unstubAllGlobals());
  const steam = (page: string) =>
    vi.stubGlobal("fetch", async (url: string | URL) =>
      String(url).includes("steamcommunity.com") ? new Response(page) : Response.json({ response: { achievements: NAMES.map((internal_name) => ({ internal_name, localized_name: internal_name, player_percent_unlocked: "10" })) } }),
    );
  it("entrega as conquistas da página nova", async () => {
    steam(fresh(DONE));
    expect(await publicUnlocks(ME, 400, true)).toEqual([{ api_name: NAMES[0], unlocked_at: "2012-11-24T17:56:50.000Z" }, { api_name: NAMES[2], unlocked_at: null }]);
  });
  it("resposta vazia não apaga o que já havia", async () => {
    steam(fresh({}, { hash: 0 }));
    expect(await publicUnlocks(ME, 400, true)).toEqual([]);
    await expect(publicUnlocks(ME, 400, true, { had: true })).rejects.toMatchObject({ kind: "unavailable" });
  });
});
