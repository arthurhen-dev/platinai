import { cn } from "@/lib/utils";

/** Marca uma parte do app que ainda está em teste. */
export function Beta({ className }: { className?: string }) {
  return <span className={cn("inline-flex h-5 shrink-0 items-center rounded-sm bg-cta px-1.5 font-sans text-[0.6875rem] font-bold leading-none tracking-wide text-on-cta", className)}>BETA</span>;
}
