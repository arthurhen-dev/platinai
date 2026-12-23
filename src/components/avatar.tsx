/* eslint-disable @next/next/no-img-element -- avatar hospedado pela Steam */
import { cn } from "@/lib/utils";

export function Avatar({ name, url, className }: { name: string; url: string | null; className?: string }) {
  return url ? (
    <img src={url} alt="" className={cn("rounded-full object-cover", className)} />
  ) : (
    <span className={cn("grid place-items-center rounded-full bg-raise text-sm font-semibold text-done-2", className)} aria-hidden="true">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
