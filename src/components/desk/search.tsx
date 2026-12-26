"use client";

import { LibraryBig, Search, Store } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { gameHref } from "@/lib/links";
import { matches } from "@/lib/text";
import { cn } from "@/lib/utils";
import { WideCover } from "../art";
import { StoreSearch } from "../store-search";
import { Input } from "../ui/field";
import { useUrlText } from "../use-url";
import type { SlimGame } from "./frame";

const SHOWN = 6;

/** Busca da barra superior. Na Biblioteca e no Explorar, é a busca da própria tela; nas outras, sugere os jogos enquanto a pessoa digita. */
export function DeskSearch({ games, className }: { games: SlimGame[]; className?: string }) {
  const path = usePathname();
  const term = useSearchParams().get("q") ?? "";
  if (path === "/biblioteca") return <LibrarySearch className={className} />;
  if (path === "/explorar") return <StoreSearch term={term} className={className} />;
  return <AnywhereSearch games={games} className={className} />;
}

const icon = "pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3";

function LibrarySearch({ className }: { className?: string }) {
  const [text, setText] = useUrlText("busca", { ate: null });
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">Buscar na biblioteca</span>
      <Search className={icon} aria-hidden="true" />
      <Input type="search" value={text} placeholder="Buscar na biblioteca" className="pl-9 pr-3" onChange={(e) => setText(e.target.value)} />
    </label>
  );
}

function AnywhereSearch({ games, className }: { games: SlimGame[]; className?: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const q = useDeferredValue(text.trim());
  const found = useMemo(() => {
    if (!q) return [];
    const start = q.toLocaleLowerCase("pt-BR");
    // Quem começa com o que foi digitado vem antes.
    return games.filter((g) => matches(g.name, q)).sort((a, b) => Number(b.name.toLocaleLowerCase("pt-BR").startsWith(start)) - Number(a.name.toLocaleLowerCase("pt-BR").startsWith(start)));
  }, [games, q]);
  const library = `/biblioteca?busca=${encodeURIComponent(text.trim())}`;
  const close = () => {
    setOpen(false);
    setText("");
  };
  const step = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      if (!open) return;
      e.stopPropagation();
      setOpen(false);
      return box.current?.querySelector("input")?.focus();
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const all = [...(box.current?.querySelectorAll<HTMLElement>("input, [data-sugestoes] a") ?? [])];
    const to = all[all.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1)];
    if (!to || !open) return;
    e.preventDefault();
    to.focus();
  };
  const row = "flex min-h-11 items-center gap-3 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-raise focus:bg-raise";
  return (
    <form
      ref={box}
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        router.push(library);
        close();
      }}
      onKeyDown={step}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <label className="block">
        <span className="sr-only">Buscar jogo</span>
        <Search className={icon} aria-hidden="true" />
        <Input
          type="search"
          value={text}
          placeholder="Buscar jogo"
          className="pl-9 pr-3"
          autoComplete="off"
          enterKeyHint="search"
          aria-expanded={open && Boolean(q)}
          aria-controls="sugestoes"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
        />
      </label>
      {open && q && (
        <div id="sugestoes" data-sugestoes className="absolute left-0 top-full z-50 mt-1.5 w-full min-w-[18rem] rounded-md border border-edge bg-pop p-1 shadow-[0_8px_24px_rgb(0_0_0/0.4)] max-sm:fixed max-sm:inset-x-3 max-sm:top-[calc(var(--top)+var(--barra))] max-sm:w-auto">
          {found.length > 0 ? (
            <ul aria-label="Jogos encontrados">
              {found.slice(0, SHOWN).map((g) => (
                <li key={g.appId}>
                  <Link href={gameHref(g.appId)} onClick={close} className={row}>
                    <WideCover game={g} className="w-12 shrink-0 rounded-[2px]" />
                    <span className="min-w-0 flex-1 truncate font-medium">{g.name}</span>
                    {g.percent !== null && <span className="nums text-xs text-ink-2">{g.percent}%</span>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 py-3 text-sm text-ink-2">Nenhum jogo na biblioteca.</p>
          )}
          <div className="mt-1 border-t border-line pt-1">
            {found.length > 0 && (
              <Link href={library} onClick={close} className={cn(row, "text-ink-2")}>
                <LibraryBig className="size-4 shrink-0" aria-hidden="true" /> Ver na Biblioteca ({found.length})
              </Link>
            )}
            <Link href={`/explorar?q=${encodeURIComponent(q)}`} onClick={close} className={cn(row, "text-ink-2")}>
              <Store className="size-4 shrink-0" aria-hidden="true" /> Buscar no Explorar
            </Link>
          </div>
        </div>
      )}
    </form>
  );
}
