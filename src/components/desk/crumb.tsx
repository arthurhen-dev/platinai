"use client";

import { useEffect, useSyncExternalStore } from "react";

let current: string | null = null;
const watchers = new Set<() => void>();
const watch = (notify: () => void) => {
  watchers.add(notify);
  return () => void watchers.delete(notify);
};
function put(name: string | null) {
  current = name;
  for (const notify of watchers) notify();
}
export const useCrumb = () => useSyncExternalStore(watch, () => current, () => null);

/** A página diz o nome do que está aberto, para a barra superior mostrar o caminho até ele. */
export function Crumb({ name }: { name: string }) {
  useEffect(() => {
    put(name);
    return () => {
      if (current === name) put(null);
    };
  }, [name]);
  return null;
}
