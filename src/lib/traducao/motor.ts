import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import type { Worker } from "node:worker_threads";
import { missedOrder, polish, prepare, withOrder } from "./texto";

/** Pasta do tradutor, que vai junto com o programa de PC. Sem ela, os textos ficam como a Steam publicou. */
const folder = () => {
  const dir = process.env.TRADUTOR_DIR?.trim();
  return dir && existsSync(/* turbopackIgnore: true */ path.join(dir, "worker.cjs")) ? dir : null;
};
export const canTranslate = () => folder() !== null;

const IDLE = 60_000;
interface Engine {
  worker: Worker;
  waiting: Map<number, { done: (texts: string[]) => void; fail: (error: Error) => void }>;
  sleep?: NodeJS.Timeout;
}
let engine: Engine | null = null;
let count = 0;

function open(): Engine {
  if (engine) return engine;
  // Pego assim para o empacotador não tentar embutir o tradutor, que fica em arquivos à parte.
  const threads = process.getBuiltinModule("node:worker_threads");
  const worker = new threads.Worker(path.join(/* turbopackIgnore: true */ folder()!, "worker.cjs"));
  const mine: Engine = { worker, waiting: new Map() };
  const close = (error: Error) => {
    if (engine === mine) engine = null;
    for (const { fail } of mine.waiting.values()) fail(error);
    mine.waiting.clear();
  };
  worker.on("message", (m: { id: number; texts?: string[]; error?: string }) => {
    const job = mine.waiting.get(m.id);
    mine.waiting.delete(m.id);
    if (m.texts) job?.done(m.texts);
    else job?.fail(new Error(m.error));
  });
  worker.on("error", close);
  worker.on("exit", () => close(new Error("O tradutor fechou.")));
  worker.unref();
  return (engine = mine);
}

/** Um minuto sem uso e o tradutor sai da memória: ele ocupa uns 150 MB. */
function run(texts: string[]): Promise<string[]> {
  const mine = open();
  clearTimeout(mine.sleep);
  mine.sleep = setTimeout(() => {
    if (mine.waiting.size) return;
    if (engine === mine) engine = null;
    void mine.worker.terminate();
  }, IDLE);
  mine.sleep.unref();
  return new Promise((done, fail) => {
    const id = ++count;
    mine.waiting.set(id, { done, fail });
    mine.worker.postMessage({ id, texts });
  });
}

/** Cada texto em português, ou null quando a tradução não ficou boa. */
export async function translate(texts: string[]): Promise<(string | null)[]> {
  if (!texts.length) return [];
  const source = texts.map(prepare);
  const got = await run(source);
  const again = source.map((s, i) => missedOrder(s, got[i]));
  const at = again.flatMap((rest, i) => (rest === null ? [] : [i]));
  if (at.length) {
    const rest = await run(at.map((i) => again[i]!));
    at.forEach((i, n) => (got[i] = withOrder(source[i], rest[n])));
  }
  return source.map((s, i) => polish(s, got[i]));
}
