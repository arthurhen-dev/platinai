import { Hourglass } from "lucide-react";
import { CATEGORY_SHORT } from "@/lib/classify";
import type { Achievement, Origin } from "@/lib/types";
import { cn } from "@/lib/utils";

const ORIGIN: Record<Origin, string> = {
  verified: "confirmado por uma fonte",
  user: "definido por você",
  estimate: "estimado pelo texto oficial",
};

export function Tag({ children, tone = "plain", title }: { children: React.ReactNode; tone?: "plain" | "rose" | "dashed"; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-[1.375rem] items-center gap-1 whitespace-nowrap rounded-sm border px-1.5 text-xs",
        tone === "rose" ? "border-rose/40 bg-rose-deep text-rose" : "border-edge text-ink-2",
        tone === "dashed" && "border-dashed",
      )}
    >
      {children}
    </span>
  );
}

/** Até quando dá para fazer uma conquista que se perde. */
export function Deadline({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-1.5 flex max-w-[72ch] gap-1.5 text-sm text-rose">
      <Hourglass className="mt-[0.2rem] size-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

/** Contorno tracejado = estimativa. Contorno cheio = fonte ou decisão do usuário. */
export function AchievementTags({ a }: { a: Achievement }) {
  const sample = a.facts && !a.facts.sourceUrl ? "dado de exemplo" : null;
  if (!a.missable && a.category === "misc" && !a.facts?.difficulty && (!a.hidden || a.unlocked)) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {a.missable && (
        <Tag tone="rose" title={`Perdível: ${(a.missableOrigin === "verified" && sample) || ORIGIN[a.missableOrigin!]}`}>
          Perdível
        </Tag>
      )}
      {a.category !== "misc" && (
        <Tag
          tone={a.categoryOrigin === "estimate" ? "dashed" : "plain"}
          title={`Tipo ${(a.categoryOrigin === "verified" && sample) || ORIGIN[a.categoryOrigin]}`}
        >
          {CATEGORY_SHORT[a.category]}
          {a.categoryOrigin === "estimate" && <span className="sr-only"> (estimativa)</span>}
        </Tag>
      )}
      {a.facts?.difficulty && <Tag title="Dificuldade de 1 a 5">Dificuldade {a.facts.difficulty}/5</Tag>}
      {a.hidden && !a.unlocked && <Tag>Oculta</Tag>}
    </span>
  );
}
