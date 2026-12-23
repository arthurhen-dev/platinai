import { percent } from "@/lib/progress";
import { cn } from "@/lib/utils";

export function ProgressBar({ unlocked, total, className, label }: { unlocked: number; total: number; className?: string; label: string }) {
  const p = percent(unlocked, total);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={p}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-1 w-full overflow-hidden bg-line", className)}
    >
      <div className={cn("h-full", p === 100 ? "plate" : "bg-blue")} style={{ width: `${p}%` }} />
    </div>
  );
}

export function Ring({ unlocked, total, size = 44 }: { unlocked: number; total: number; size?: number }) {
  const p = percent(unlocked, total);
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" fill="none">
        <circle cx="22" cy="22" r={r} stroke="var(--color-line)" strokeWidth="3.5" />
        <circle
          cx="22"
          cy="22"
          r={r}
          stroke={p === 100 ? "var(--color-done)" : "var(--color-blue)"}
          strokeWidth="3.5"
          strokeDasharray={`${(c * p) / 100} ${c}`}
        />
      </svg>
      <span className="nums font-semibold" style={{ fontSize: Math.max(11, size * 0.24) }}>{p}%</span>
    </span>
  );
}
