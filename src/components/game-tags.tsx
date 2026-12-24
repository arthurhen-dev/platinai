import Link from "next/link";
import { cn } from "@/lib/utils";

/** Tags do jogo na Steam. Na biblioteca, cada uma leva aos seus jogos do mesmo tipo. */
export function GameTags({ tags, link = true, className }: { tags: string[]; link?: boolean; className?: string }) {
  if (!tags.length) return null;
  const chip = "inline-flex h-8 items-center rounded-control border border-line bg-panel px-3 text-sm text-ink-2 pointer-coarse:h-10";
  return (
    <ul className={cn("flex flex-wrap gap-2", className)} aria-label="Tags do jogo">
      {tags.map((t) => (
        <li key={t}>
          {link ? (
            <Link href={`/biblioteca?tag=${encodeURIComponent(t)}`} className={cn(chip, "hover:bg-raise hover:text-ink")}>
              {t}
            </Link>
          ) : (
            <span className={chip}>{t}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
