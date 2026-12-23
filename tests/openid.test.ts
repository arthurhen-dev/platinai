import { afterEach, describe, expect, it, vi } from "vitest";
import { loginUrl, verifyLogin } from "@/lib/steam/openid";

const RETURN = "http://localhost:3000/api/auth/steam/callback?state=abc";
const ID = "https://steamcommunity.com/openid/id/76561198000000001";
const NOW = Date.parse("2026-12-21T12:00:00Z");

const response = (change: Record<string, string> = {}) =>
  new URLSearchParams(
    Object.entries({
      ns: "http://specs.openid.net/auth/2.0",
      mode: "id_res",
      op_endpoint: "https://steamcommunity.com/openid/login",
      claimed_id: ID,
      identity: ID,
      return_to: RETURN,
      response_nonce: "2026-12-21T11:59:30Zabcdef",
      assoc_handle: "1234567890",
      signed: "signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle",
      sig: "x",
      ...change,
    }).map(([k, v]) => [`openid.${k}`, v]),
  );
const steam = (body: string, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));
afterEach(() => vi.unstubAllGlobals());

describe("login com a Steam", () => {
  it("monta o pedido sem dados do usuário", () => {
    const url = new URL(loginUrl("http://localhost:3000", RETURN));
    expect(url.origin + url.pathname).toBe("https://steamcommunity.com/openid/login");
    expect(url.searchParams.get("openid.return_to")).toBe(RETURN);
  });

  it("aceita uma resposta confirmada pela Steam", async () => {
    steam("ns:http://specs.openid.net/auth/2.0\nis_valid:true\n");
    expect(await verifyLogin(response(), RETURN, NOW)).toEqual({ ok: true, steamId: "76561198000000001" });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("https://steamcommunity.com/openid/login");
    expect((init!.body as URLSearchParams).get("openid.mode")).toBe("check_authentication");
  });

  it("recusa quando a Steam não confirma", async () => {
    steam("is_valid:false\n");
    expect(await verifyLogin(response(), RETURN, NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it.each([
    ["servidor de identidade falso", { op_endpoint: "https://steamcommunity.com.evil.com/openid/login" }],
    ["identidade de outro domínio", { claimed_id: "https://evil.com/openid/id/76561198000000001", identity: "https://evil.com/openid/id/76561198000000001" }],
    ["sufixo no steamId", { claimed_id: `${ID}/x`, identity: `${ID}/x` }],
    ["retorno para outro site", { return_to: "https://outro.com/callback" }],
    ["campo fora da assinatura", { signed: "signed,op_endpoint,identity,return_to,response_nonce,assoc_handle" }],
    ["resposta antiga", { response_nonce: "2026-12-21T11:40:00Zabcdef" }],
  ])("recusa sem consultar a Steam: %s", async (_name, change) => {
    steam("is_valid:true\n");
    expect(await verifyLogin(response(change), RETURN, NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("recusa parâmetros duplicados", async () => {
    steam("is_valid:true\n");
    const q = response();
    q.append("openid.claimed_id", "https://steamcommunity.com/openid/id/76561198000000002");
    expect((await verifyLogin(q, RETURN, NOW)).ok).toBe(false);
  });

  it("diferencia cancelamento e Steam fora do ar", async () => {
    expect(await verifyLogin(new URLSearchParams({ "openid.mode": "cancel" }), RETURN)).toEqual({ ok: false, reason: "cancelled" });
    steam("erro", 503);
    expect(await verifyLogin(response(), RETURN, NOW)).toEqual({ ok: false, reason: "unreachable" });
  });
});
