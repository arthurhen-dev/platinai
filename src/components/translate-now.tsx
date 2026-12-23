"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Pede a tradução das descrições que ainda estão em inglês e troca na tela conforme ficam prontas. */
export function TranslateNow({ appId }: { appId: number }) {
  const router = useRouter();
  useEffect(() => {
    let here = true;
    void (async () => {
      // Cada pedido trabalha pouco mais de um segundo: a primeira tela muda logo, sem esperar o jogo inteiro.
      for (let turn = 0; here && turn < 200; turn++) {
        const res = await fetch(`/api/traducao?jogo=${appId}`, { method: "POST" }).catch(() => null);
        const body = res?.ok ? ((await res.json()) as { changed: number; left: number }) : null;
        if (!here || !body) return;
        if (body.changed) router.refresh();
        if (!body.left) return;
      }
    })();
    return () => {
      here = false;
    };
  }, [appId, router]);
  return null;
}
