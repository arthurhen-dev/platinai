import { num } from "@/lib/format";

/** Barras horizontais com o valor escrito ao lado: não depende de passar o mouse. */
export function RankedBars({ rows, format = num }: { rows: { label: string; value: number; note?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="grid gap-3.5">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${format(r.value)}`}>
          <div className="mb-1.5 flex items-baseline justify-between gap-4 text-sm">
            <span className="min-w-0 truncate">
              {r.label} {r.note && <span className="text-ink-3">{r.note}</span>}
            </span>
            <span className="nums shrink-0 text-ink-2">{format(r.value)}</span>
          </div>
          <div className="h-2 bg-panel">
            <div className="h-full rounded-r-[3px] bg-blue" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 2 : 0 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
