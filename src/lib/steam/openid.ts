const ENDPOINT = "https://steamcommunity.com/openid/login";
const NS = "http://specs.openid.net/auth/2.0";
const SELECT = "http://specs.openid.net/auth/2.0/identifier_select";
const CLAIMED_ID = /^https:\/\/steamcommunity\.com\/openid\/id\/(7656119\d{10})$/;
const MUST_BE_SIGNED = ["op_endpoint", "claimed_id", "identity", "return_to", "response_nonce", "assoc_handle"];
const MAX_AGE_MS = 5 * 60 * 1000;

export function loginUrl(appUrl: string, returnTo: string): string {
  const params = new URLSearchParams({
    "openid.ns": NS,
    "openid.mode": "checkid_setup",
    "openid.return_to": returnTo,
    "openid.realm": appUrl,
    "openid.identity": SELECT,
    "openid.claimed_id": SELECT,
  });
  return `${ENDPOINT}?${params}`;
}

export type VerifyResult = { ok: true; steamId: string } | { ok: false; reason: "cancelled" | "invalid" | "unreachable" };

/**
 * Valida a resposta do OpenID. O steamId só é aceito depois que a própria Steam
 * confirma a assinatura (check_authentication), sempre no endereço fixo dela.
 */
export async function verifyLogin(
  query: URLSearchParams,
  expectedReturnTo: string,
  now = Date.now(),
): Promise<VerifyResult> {
  const get = (k: string) => query.get(`openid.${k}`) ?? "";
  if (get("mode") === "cancel") return { ok: false, reason: "cancelled" };

  const invalid = { ok: false, reason: "invalid" } as const;
  // Parâmetros repetidos permitiriam validar um valor e usar outro.
  const keys = [...query.keys()].filter((k) => k.startsWith("openid."));
  if (new Set(keys).size !== keys.length) return invalid;

  if (get("ns") !== NS || get("mode") !== "id_res" || get("op_endpoint") !== ENDPOINT) return invalid;
  if (get("return_to") !== expectedReturnTo) return invalid;
  const signed = get("signed").split(",");
  if (!MUST_BE_SIGNED.every((f) => signed.includes(f))) return invalid;

  const steamId = CLAIMED_ID.exec(get("claimed_id"))?.[1];
  if (!steamId || get("identity") !== get("claimed_id")) return invalid;

  const issued = Date.parse(get("response_nonce").slice(0, 20));
  if (!Number.isFinite(issued) || Math.abs(now - issued) > MAX_AGE_MS) return invalid;

  const body = new URLSearchParams();
  for (const k of keys) body.set(k, query.get(k)!);
  body.set("openid.mode", "check_authentication");
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      body,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: false, reason: "unreachable" };
    const lines = (await res.text()).split("\n").map((l) => l.trim());
    return lines.includes("is_valid:true") ? { ok: true, steamId } : invalid;
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}
