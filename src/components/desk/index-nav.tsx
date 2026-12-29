"use client";

import { useEffect, useRef, useState } from "react";
import { useSkin } from "../skin";

interface Item {
  id: string;
  title: string;
}

/** Vapor: as partes de Ajustes em uma lista ao lado, para ir direto a cada uma. Nos outros temas, só o conteúdo. */
export function WithIndex({ children }: { children: React.ReactNode }) {
  const desk = useSkin() === "vapor";
  const box = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [here, setHere] = useState("");
  useEffect(() => {
    if (!desk || !box.current) return;
    const root = box.current;
    const parts = () => [...root.querySelectorAll<HTMLElement>("[data-ajuste]")].filter((s) => s.offsetHeight > 0);
    const read = () => {
      const next = parts().map((s) => {
        const title = s.querySelector("h2")?.textContent?.trim() ?? "";
        s.id ||= `ajuste-${title.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "")}`;
        return { id: s.id, title };
      });
      setItems((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    const follow = () => {
      const all = parts();
      // A do alto da tela. No fim da página, a última, mesmo que ela não chegue ao alto.
      const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      setHere((end ? all.at(-1) : (all.findLast((s) => s.getBoundingClientRect().top < 160) ?? all[0]))?.id ?? "");
    };
    read();
    follow();
    // Partes que só existem no programa de PC chegam depois.
    const watch = new MutationObserver(() => (read(), follow()));
    watch.observe(root, { childList: true, subtree: true });
    addEventListener("scroll", follow, { passive: true });
    return () => {
      watch.disconnect();
      removeEventListener("scroll", follow);
    };
  }, [desk]);
  if (!desk) return children;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[13rem_minmax(0,58rem)]">
      <nav aria-label="Partes de Ajustes" className="desk-panel sticky top-[calc(var(--top)+var(--barra)+1.5rem)] p-2 max-lg:hidden">
        <ul className="grid gap-0.5">
          {items.map((i) => (
            <li key={i.id}>
              <a href={`#${i.id}`} aria-current={i.id === here ? "true" : undefined} className="desk-item">
                <span className="truncate">{i.title}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div ref={box} className="min-w-0">
        {children}
      </div>
    </div>
  );
}
