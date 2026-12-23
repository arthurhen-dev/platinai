import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const base = "h-10 w-full rounded-md border border-edge bg-bg px-3 text-base text-ink placeholder:text-ink-3 sm:text-sm";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(base, className)} {...props} />;
}

/** Select nativo: abre o seletor do próprio celular e funciona dentro do overlay. */
export function Select({ className, wrap, ...props }: React.ComponentProps<"select"> & { wrap?: string }) {
  return (
    <span className={cn("relative inline-block", wrap)}>
      <select className={cn(base, "appearance-none pr-9", className)} {...props} />
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
    </span>
  );
}
