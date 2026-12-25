"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { hours, num, plural } from "@/lib/format";

export interface ChartRow {
  label: string;
  /** Nome completo do período, para o detalhe e a tabela */
  detail?: string;
  /** null = sem informação */
  value: number | null;
}
type Kind = "achievements" | "minutes";

const show = (kind: Kind, value: number | null) =>
  value === null ? "Duração não registrada" : kind === "minutes" ? (value === 0 ? "Sem registro" : hours(value)) : plural(value, "conquista", "conquistas");

function Tip({ active, payload, kind }: { active?: boolean; payload?: readonly { payload?: ChartRow }[]; kind: Kind }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="nums max-w-56 rounded-md border border-edge bg-pop px-3 py-2 text-sm">
      <p className="font-medium">{show(kind, row.value)}</p>
      <p className="text-ink-2">{row.detail ?? row.label}</p>
    </div>
  );
}

const tick = { fill: "var(--color-ink-2)", fontSize: 12 };

export function ColumnChart({ rows, kind, label, className = "h-56" }: { rows: ChartRow[]; kind: Kind; label: string; className?: string }) {
  // Horas no eixo em passos inteiros; abaixo de uma hora, minutos.
  const top = Math.max(0, ...rows.map((r) => r.value ?? 0));
  const step = kind === "minutes" ? [15, 30, 60, 120, 180, 240, 360, 600].find((s) => top / s <= 4) ?? Math.ceil(top / 240) * 60 : null;
  const ticks = step && top > 0 ? Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step) : undefined;
  return (
    <figure>
      <div className={`${className} w-full overflow-hidden`} role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 176 }}>
          <BarChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: -4 }} barCategoryGap={2} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--color-edge)" }} tick={tick} interval="preserveStartEnd" minTickGap={12} />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={tick}
              width={kind === "minutes" ? 52 : 36}
              ticks={ticks}
              domain={ticks ? [0, ticks.at(-1)!] : [0, (max: number) => Math.max(4, max)]}
              tickFormatter={(v: number) => (kind === "minutes" ? (v === 0 ? "0" : hours(v)) : num(v))}
            />
            <Tooltip cursor={{ fill: "var(--color-raise)" }} content={<Tip kind={kind} />} isAnimationActive={false} />
            <Bar dataKey="value" fill="var(--color-blue)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-1 text-sm text-ink-2">
        <summary className="inline-flex min-h-9 cursor-pointer items-center">Ver em tabela</summary>
        <table className="nums mt-1 w-full max-w-md">
          <thead className="sr-only">
            <tr>
              <th>Período</th>
              <th>{kind === "minutes" ? "Tempo" : "Conquistas"}</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r, i) => (
              <tr key={i} className="border-b border-line">
                <td className="py-1 pr-4">{r.detail ?? r.label}</td>
                <td className="whitespace-nowrap py-1 text-right">{show(kind, r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
