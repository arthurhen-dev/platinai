"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { UnlockEvent } from "@/lib/types";
import { desktop, useDesktop } from "./desktop";

interface Live {
  /** Jogo aberto agora */
  appId: number | null;
  startedAt: string | null;
  unlocks: UnlockEvent[];
  /** Muda quando sai uma conquista: quem mostra progresso relê */
  version: number;
}
const Context = createContext<Live>({ appId: null, startedAt: null, unlocks: [], version: 0 });
export const useLive = () => useContext(Context);

const BEAT = 30_000;
/** A Steam leva de segundos a um minuto para publicar a conquista na API. */
const RETRIES = [1500, 5000, 12_000, 25_000, 45_000];

/** Enquanto o jogo está aberto, registra a sessão e confere as conquistas novas no servidor. */
export function LiveProvider({ running, children }: { running: number | null; children: React.ReactNode }) {
  const router = useRouter();
  const since = useDesktop()?.since ?? null;
  const [live, setLive] = useState<Live>({ appId: null, startedAt: null, unlocks: [], version: 0 });
  const count = useRef(0);

  const beat = useCallback(
    async (appId: number, from: string, expect?: string): Promise<UnlockEvent[]> => {
      const res = await fetch("/api/ao-vivo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ appId, since: from, expect }) }).catch(() => null);
      if (!res?.ok) return [];
      const body = (await res.json()) as { startedAt: string | null; game: { unlocked: number; total: number } | null; unlocks: UnlockEvent[] };
      const fresh = body.unlocks.length > count.current;
      count.current = body.unlocks.length;
      setLive((l) => ({ appId, startedAt: body.startedAt ?? from, unlocks: body.unlocks, version: l.version + (fresh ? 1 : 0) }));
      if (fresh) {
        router.refresh();
        desktop()?.unlocks(
          body.unlocks.map((u) => ({
            appId: u.appId,
            apiName: u.apiName,
            name: u.name,
            detail: body.game ? `${u.gameName}, ${body.game.unlocked} de ${body.game.total}` : u.gameName,
            iconUrl: u.iconUrl,
            at: Date.parse(u.unlockedAt!),
          })),
        );
      }
      return body.unlocks;
    },
    [router],
  );

  useEffect(() => {
    count.current = 0;
    if (!running) return;
    let alive = true;
    const from = new Date((since ?? Date.now()) - 60_000).toISOString();
    void beat(running, from);
    const timer = setInterval(() => beat(running, from), BEAT);
    const stop = desktop()?.onUnlock(async (u) => {
      if (u.appId !== running) return;
      for (const wait of RETRIES) {
        await new Promise((r) => setTimeout(r, wait));
        if (!alive || (await beat(running, from, u.apiName)).some((x) => x.apiName === u.apiName)) return;
      }
    });
    return () => {
      alive = false;
      clearInterval(timer);
      stop?.();
    };
  }, [running, since, beat]);

  return <Context.Provider value={running && live.appId === running ? live : { appId: running, startedAt: null, unlocks: [], version: live.version }}>{children}</Context.Provider>;
}
