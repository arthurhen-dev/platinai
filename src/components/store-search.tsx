"use client";

import { LoaderCircle, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Input } from "./ui/field";

/** Espera a pessoa parar de digitar: cada busca vai até a Steam. */
const PAUSE = 450;

/** Busca enquanto a pessoa digita, como a da Biblioteca. */
export function StoreSearch({ term, className = "max-w-xl" }: { term: string; className?: string }) {
  const router = useRouter();
  const [text, setText] = useState(term);
  const [busy, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const asked = useRef(term);

  // O endereço mudou por fora (Limpar, uma categoria, a aba de novo): o campo acompanha.
  useEffect(() => {
    if (term === asked.current) return;
    asked.current = term;
    setText(term);
  }, [term]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const search = (value: string) => {
    clearTimeout(timer.current);
    const next = value.trim();
    // Uma letra só acharia a loja inteira.
    if (next === asked.current || next.length === 1) return;
    asked.current = next;
    start(() => router.replace(next ? `/explorar?q=${encodeURIComponent(next)}` : "/explorar", { scroll: false }));
  };
  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        search(text);
      }}
    >
      <label className="relative block">
        <span className="sr-only">Buscar jogo na Steam</span>
        {busy ? (
          <LoaderCircle className="absolute left-4 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-2" aria-label="Buscando" />
        ) : (
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
        )}
        <Input
          type="search"
          value={text}
          maxLength={80}
          placeholder="Buscar jogo na Steam"
          className="pl-11"
          enterKeyHint="search"
          onChange={(e) => {
            const { value } = e.target;
            setText(value);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => search(value), PAUSE);
          }}
        />
      </label>
    </form>
  );
}
