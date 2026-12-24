import { cn } from "@/lib/utils";

/**
 * Um P cuja barriga é um anel de progresso. O último trecho, separado, é a conquista que falta:
 * azul enquanto há o que fazer, na cor do resto quando tudo foi concluído.
 */
export function Mark({ className, complete = false }: { className?: string; complete?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7 shrink-0", className)} aria-hidden="true" fill="none">
      <path d="M17.4 4.3a9 9 0 1 1-9 9V30" stroke="var(--color-ink)" strokeWidth="4.6" />
      <path d="M8.75 10.6a9 9 0 0 1 5.9-5.9" stroke={complete ? "var(--color-ink)" : "var(--color-blue)"} strokeWidth="4.6" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Mark />
      <span className="display text-[1.3rem]">Platin.ai</span>
    </span>
  );
}
