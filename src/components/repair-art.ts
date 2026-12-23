"use client";

import { useEffect, useState } from "react";

export interface FreshArt {
  cover: string | null;
  header: string | null;
  hero: string | null;
}

/** Uma pergunta por jogo a cada abertura, e todas as da tela em um pedido só. */
const asked = new Map<number, Promise<FreshArt | null>>();
let queue: { id: number; done: (art: FreshArt | null) => void }[] = [];

function send() {
  const all = queue;
  queue = [];
  for (let i = 0; i < all.length; i += 60) {
    const part = all.slice(i, i + 60);
    void fetch("/api/capas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: part.map((p) => p.id) }) })
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, FreshArt>>) : {}))
      .catch(() => ({}))
      .then((found: Record<string, FreshArt>) => {
        for (const { id, done } of part) {
          // Sem resposta, a próxima tela pode perguntar de novo.
          if (!found[id]) asked.delete(id);
          done(found[id] ?? null);
        }
      });
  }
}

function ask(id: number) {
  let answer = asked.get(id);
  if (!answer) {
    answer = new Promise((done) => {
      if (!queue.length) setTimeout(send, 60);
      queue.push({ id, done });
    });
    asked.set(id, answer);
  }
  return answer;
}

/** Quando nenhum endereço da imagem funciona, busca o atual. undefined = ainda perguntando. */
export function useFreshArt(appId: number, broken: boolean): FreshArt | null | undefined {
  const [found, setFound] = useState<{ appId: number; art: FreshArt | null }>();
  useEffect(() => {
    if (!broken) return;
    let here = true;
    void ask(appId).then((art) => here && setFound({ appId, art }));
    return () => {
      here = false;
    };
  }, [appId, broken]);
  return found?.appId === appId ? found.art : undefined;
}
