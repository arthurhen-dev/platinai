"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

/**
 * Filtros guardados no endereço da página. Assim o Voltar devolve a tela como estava,
 * e tocar na aba de novo começa do zero. Troca o endereço sem criar outra tela no histórico.
 */
export function useUrl() {
  const params = useSearchParams();
  const set = useCallback((patch: Record<string, string | null>) => {
    const next = new URLSearchParams(location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    history.replaceState(null, "", query ? `?${query}` : location.pathname);
  }, []);
  return [params, set] as const;
}

/** Campo de busca: a letra aparece na hora e o endereço acompanha. `also`: o que mais muda quando a busca muda. */
export function useUrlText(name: string, also: Record<string, null> = {}) {
  const [params, set] = useUrl();
  const [text, setText] = useState(params.get(name) ?? "");
  const [extra] = useState(also);
  const change = useCallback(
    (value: string) => {
      setText(value);
      set({ ...extra, [name]: value.trim() || null });
    },
    [set, name, extra],
  );
  // O endereço mudou por fora, como ao tocar na aba de novo: o campo acompanha.
  useEffect(() => {
    const now = new URLSearchParams(location.search).get(name) ?? "";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText((was) => (was.trim() === now ? was : now));
  }, [params, name]);
  return [text, change] as const;
}
