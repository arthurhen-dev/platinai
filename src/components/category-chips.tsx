"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Quantas aparecem de cara. O resto abre em "Mais categorias". */
const FIRST = 8;

export function CategoryChips({ items, active }: { items: { slug: string; name: string }[]; active: string }) {
  const [all, setAll] = useState(false);
  // A escolhida nunca some, mesmo quando está entre as guardadas.
  const shown = all ? items : items.filter((s, i) => i < FIRST || s.slug === active);
  return (
    <nav aria-label="Categorias" className={cn("mt-6 flex gap-2 sm:flex-wrap", all ? "flex-wrap" : "scroll-hide -mx-4 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0")}>
      {shown.map((s) => (
        <Link key={s.slug} href={s.slug ? `/explorar?categoria=${s.slug}` : "/explorar"} aria-current={s.slug === active ? "page" : undefined} className="chip">
          {s.name}
        </Link>
      ))}
      <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="chip text-ink">
        {all ? "Menos categorias" : "Mais categorias"}
        <ChevronDown className={cn("size-4 transition-transform duration-200", all && "rotate-180")} aria-hidden="true" />
      </button>
    </nav>
  );
}
