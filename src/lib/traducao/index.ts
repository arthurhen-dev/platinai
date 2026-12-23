import "server-only";
import { TRADUCOES } from "@/content/traducoes";
import { adminClient } from "../supabase/server";
import type { Achievement } from "../types";
import { canTranslate, translate } from "./motor";
import { inEnglish } from "./texto";

/** Nome em português, quando o jogo tem tradução feita à mão em src/content/traducoes. */
export const nameOf = (appId: number, apiName: string, name: string): string => TRADUCOES.get(appId)?.[apiName]?.[0] ?? name;

interface Row {
  api_name: string;
  description: string | null;
  description_pt?: string | null;
  translated_from?: string | null;
}

/**
 * Troca o inglês pelo português: a tradução feita à mão vale para nome e descrição.
 * Nos outros jogos, só a descrição é traduzida, pelo tradutor do programa: título curto e com trocadilho sai errado.
 */
export function inPortuguese(appId: number, list: Achievement[], rows: Row[]): Achievement[] {
  const hand = TRADUCOES.get(appId);
  if (hand) {
    return list.map((a) => {
      const [name, description] = hand[a.apiName] ?? [];
      return name ? { ...a, name, description: description ?? a.description, original: { name: a.name, description: a.description } } : a;
    });
  }
  const from = new Map(rows.map((r) => [r.api_name, r]));
  const english = canTranslate() ? inEnglish(list.map((a) => a.description)) : [];
  return list.map((a, i) => {
    const row = from.get(a.apiName);
    const done = Boolean(row?.translated_from) && row!.translated_from === a.description;
    if (done) return row!.description_pt ? { ...a, description: row!.description_pt, original: { name: a.name, description: a.description } } : a;
    return english[i] ? { ...a, untranslated: true } : a;
  });
}

const BATCH = 8;
const busy = new Map<number, Promise<{ changed: number; left: number }>>();

/** Traduz o que falta de um jogo durante até `ms` e guarda. O que falta fazer vem primeiro, das mais comuns para as mais raras. */
export function translateGame(appId: number, pending: Achievement[], ms = 1500): Promise<{ changed: number; left: number }> {
  const running = busy.get(appId);
  if (running) return running;
  const work = (async () => {
    const queue = pending.filter((a) => a.untranslated).sort((a, b) => Number(a.unlocked) - Number(b.unlocked) || (b.percent ?? -1) - (a.percent ?? -1));
    const end = Date.now() + ms;
    let changed = 0;
    while (queue.length && Date.now() < end) {
      const part = queue.splice(0, BATCH);
      const texts = await translate(part.map((a) => a.description!));
      const items = part.map((a, i) => ({ api_name: a.apiName, source: a.description, text: texts[i] }));
      const { error } = await adminClient().rpc("save_translation", { p_app: appId, p_items: items });
      if (error) throw new Error(error.message);
      changed += texts.filter(Boolean).length;
    }
    return { changed, left: queue.length };
  })();
  busy.set(appId, work);
  void work.finally(() => busy.delete(appId)).catch(() => {});
  return work;
}
