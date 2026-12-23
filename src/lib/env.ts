import "server-only";

const read = (name: string) => process.env[name]?.trim() || undefined;

/** Lido a cada chamada para que o build não precise das variáveis. */
export function env() {
  const provider = read("AI_PROVIDER");
  const aiKey = read("AI_API_KEY");
  const aiModel = read("AI_MODEL");
  const aiBaseUrl = read("AI_BASE_URL");
  const ai =
    provider === "anthropic" && aiKey
      ? { provider: "anthropic" as const, key: aiKey, model: aiModel ?? "claude-sonnet-5-6" }
      : provider === "openai-compatible" && aiKey && aiModel && aiBaseUrl
        ? { provider: "openai-compatible" as const, key: aiKey, model: aiModel, baseUrl: aiBaseUrl.replace(/\/$/, "") }
        : null;
  const limit = Number(read("AI_DAILY_LIMIT") ?? 40);

  return {
    local: localMode(),
    appUrl: (read("APP_URL") ?? "http://localhost:3000").replace(/\/$/, ""),
    steamKey: read("STEAM_API_KEY"),
    steamLanguage: read("STEAM_LANGUAGE") ?? "brazilian",
    supabaseUrl: read("SUPABASE_URL"),
    supabaseAnonKey: read("SUPABASE_ANON_KEY"),
    supabaseServiceKey: read("SUPABASE_SERVICE_ROLE_KEY"),
    ai,
    /** Chamadas de IA somando todo mundo: protege a fatura de quem hospeda. */
    aiGlobalLimit: Number(read("AI_GLOBAL_DAILY_LIMIT") ?? 500) || 0,
    vapid:
      read("VAPID_PUBLIC_KEY") && read("VAPID_PRIVATE_KEY")
        ? { publicKey: read("VAPID_PUBLIC_KEY")!, privateKey: read("VAPID_PRIVATE_KEY")! }
        : null,
    contactEmail: read("CONTACT_EMAIL"),
    /** Só no programa de PC, em que o servidor e o banco são da própria pessoa: a conta nasce confirmada. */
    emailConfirm: read("EMAIL_CONFIRM") !== "off",
    cronSecret: read("CRON_SECRET"),
    watcher: read("WATCHER") !== "off",
    overlayUrl: read("OVERLAY_DOWNLOAD_URL"),
    aiDailyLimit: Number.isFinite(limit) && limit >= 0 ? limit : 40,
  };
}

/**
 * No programa de PC, tudo fica em uma pasta deste computador e nenhuma chave é usada.
 * O segredo muda a cada abertura e só as janelas do programa e os celulares pareados o recebem.
 */
export function localMode(): { dir: string; secret: string; steamDir: string | null } | null {
  const dir = read("LOCAL_DIR");
  const secret = read("LOCAL_SECRET");
  return dir && secret ? { dir, secret, steamDir: read("STEAM_DIR") ?? null } : null;
}

/** Variáveis obrigatórias que ainda faltam para o login com a Steam funcionar. */
export function missingConfig(): string[] {
  const e = env();
  return [
    !e.steamKey && "STEAM_API_KEY",
    !e.supabaseUrl && "SUPABASE_URL",
    !e.supabaseAnonKey && "SUPABASE_ANON_KEY",
    !e.supabaseServiceKey && "SUPABASE_SERVICE_ROLE_KEY",
  ].filter((v): v is string => Boolean(v));
}

export const steamReady = () => localMode() !== null || missingConfig().length === 0;

/** A demonstração, com jogos fictícios, serve só para desenvolvimento e precisa ser pedida. */
export const demoAllowed = () => !steamReady() && read("DEMO") === "on";
