"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const never = () => () => {};
/** Só a janela do programa de PC tem o que ajustar aqui. No celular, estas partes não aparecem. */
export const useInside = () => useSyncExternalStore(never, () => Boolean(window.platifyApp?.program), () => false);

const KEYS = { toggle: "Shift+F1", pin: "Shift+F2", step: "Shift+F3" };
/** Atalhos do overlay como a pessoa deixou. Fora do programa, os de fábrica. */
export function useShortcuts() {
  const inside = useInside();
  const [keys, setKeys] = useState(KEYS);
  useEffect(() => {
    if (!inside) return;
    const read = () => void window.platifyApp!.program().then((p) => p?.shortcuts && setKeys(p.shortcuts));
    read();
    // Eles mudam na janela de overlay: ao voltar dela, confere.
    addEventListener("focus", read);
    return () => removeEventListener("focus", read);
  }, [inside]);
  return keys;
}

/** Estado do aviso de conquista. undefined: fora do programa, ou uma versão dele sem esta chave. */
export function useToasts() {
  const inside = useInside();
  const [on, setOn] = useState<boolean>();
  useEffect(() => {
    if (!inside || !window.platifyApp?.toasts) return;
    const read = () => void window.platifyApp!.program().then((p) => setOn(p?.toasts));
    read();
    // A mesma chave existe na janela de overlay: ao voltar dela, confere.
    addEventListener("focus", read);
    return () => removeEventListener("focus", read);
  }, [inside]);
  const change = (value: boolean) => {
    setOn(value);
    void window.platifyApp?.toasts(value).then((now) => now !== null && setOn(now));
  };
  return [on, change] as const;
}
