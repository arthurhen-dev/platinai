import "server-only";
import { env } from "../env";

/** Camada única de acesso a IA. A chave nunca sai do servidor. */
export class AiError extends Error {}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}
export interface Source {
  url: string;
  title: string;
}

interface AnthropicBlock {
  type: string;
  text?: string;
  name?: string;
  input?: unknown;
  content?: unknown;
  citations?: { url?: string; title?: string }[];
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(110_000),
    });
  } catch {
    throw new AiError("O provedor de IA não respondeu a tempo.");
  }
  if (!res.ok) {
    console.error("Provedor de IA:", res.status, (await res.text()).slice(0, 500));
    throw new AiError(
      res.status === 401 || res.status === 403
        ? "O provedor de IA recusou a chave configurada."
        : res.status === 429
          ? "O provedor de IA está no limite de uso. Tente em alguns minutos."
          : "O provedor de IA devolveu um erro.",
    );
  }
  return res.json();
}

async function anthropic(system: string, messages: { role: string; content: unknown }[], tools: unknown[], maxTokens: number) {
  const { ai } = env();
  if (ai?.provider !== "anthropic") throw new AiError("Provedor sem pesquisa na web.");
  const blocks: AnthropicBlock[] = [];
  const turns = [...messages];
  // Buscas longas podem pausar; basta devolver a resposta parcial para continuar.
  for (let i = 0; i < 4; i++) {
    const data = await post(
      "https://api.anthropic.com/v1/messages",
      { "x-api-key": ai.key, "anthropic-version": "2023-06-01" },
      { model: ai.model, max_tokens: maxTokens, system, messages: turns, tools },
    );
    const content = (data.content ?? []) as AnthropicBlock[];
    blocks.push(...content);
    if (data.stop_reason !== "pause_turn") break;
    turns.push({ role: "assistant", content });
  }
  return blocks;
}

/** Endereços que a pesquisa realmente devolveu. Qualquer outro link é descartado. */
function searchedSources(blocks: AnthropicBlock[]): Map<string, string> {
  const found = new Map<string, string>();
  for (const b of blocks) {
    if (b.type !== "web_search_tool_result" || !Array.isArray(b.content)) continue;
    for (const r of b.content as { url?: string; title?: string }[]) {
      if (r.url?.startsWith("https://")) found.set(r.url, r.title ?? r.url);
    }
  }
  return found;
}

const webSearch = (max: number) => ({ type: "web_search_20250305", name: "web_search", max_uses: max });

/** Pesquisa na web e devolve dados estruturados, junto com os endereços consultados. */
export async function research(
  system: string,
  prompt: string,
  tool: { name: string; description: string; input_schema: object },
  maxSearches: number,
): Promise<{ input: unknown; found: Map<string, string> } | null> {
  const blocks = await anthropic(system, [{ role: "user", content: prompt }], [webSearch(maxSearches), tool], 8000);
  const call = blocks.findLast((b) => b.type === "tool_use" && b.name === tool.name);
  return call ? { input: call.input, found: searchedSources(blocks) } : null;
}

export const canResearch = () => env().ai?.provider === "anthropic";
