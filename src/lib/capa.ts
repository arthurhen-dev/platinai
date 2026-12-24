import "server-only";
import { CAPAS } from "@/content/capas";

/** Capa conferida na loja, para quando a Steam ainda não respondeu ou não respondeu agora. */
export function knownCover(appId: number): string | null {
  const file = CAPAS.get(appId);
  return file ? `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/${file}` : null;
}
