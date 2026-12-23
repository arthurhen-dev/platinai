"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Activity } from "@/lib/activity";
import { hours, num } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Skeleton } from "./ui/skeleton";

const ColumnChart = dynamic(() => import("./charts").then((m) => m.ColumnChart), { loading: () => <Skeleton className="h-44" /> });

const PERIODS = [
  { id: "session", label: "Última sessão", chart: "nas últimas sessões" },
  { id: "week", label: "7 dias", chart: "por dia nos últimos 7 dias" },
  { id: "month", label: "30 dias", chart: "por dia nos últimos 30 dias" },
] as const;
type Period = (typeof PERIODS)[number]["id"];

/** Os três totais ficam sempre à vista; tocar em um deles muda o gráfico logo abaixo. */
function Totals({ title, value, onChange, format }: { title: string; value: Period; onChange: (p: Period) => void; format: (p: Period) => string }) {
  return (
    <div className="mb-3 grid grid-cols-3 divide-x divide-line overflow-hidden rounded-lg border border-line bg-panel" role="group" aria-label={`${title}: escolha o período do gráfico`}>
      {PERIODS.map((p) => {
        const on = value === p.id;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(p.id)}
            className={cn("flex min-w-0 flex-col items-start px-3 py-3 text-left transition-colors sm:px-4", on ? "bg-cta text-on-cta" : "hover:bg-raise")}
          >
            <span className="display nums max-w-full truncate text-2xl sm:text-3xl">{format(p.id)}</span>
            <span className={cn("mt-0.5 text-[0.8125rem]", on ? "" : "text-ink-2")}>{p.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ActivityPanel({ activity, hoursNote }: { activity: Activity; hoursNote: string | null }) {
  const [unlocks, setUnlocks] = useState<Period>("week");
  const [time, setTime] = useState<Period>("week");
  const text = (p: Period) => PERIODS.find((x) => x.id === p)!.chart;
  const minutes = (p: Period) => {
    const m = activity[p].minutes;
    return m === null ? "–" : hours(m);
  };
  const hasTime = (["session", "month"] as const).some((p) => activity[p].bars.some((b) => b.minutes));
  return (
    <div className="grid gap-x-12 gap-y-10 xl:grid-cols-2">
      <section aria-labelledby="g-conquistas">
        <h2 id="g-conquistas" className="display mb-4 text-lg">
          Conquistas
        </h2>
        <Totals title="Conquistas" value={unlocks} onChange={setUnlocks} format={(p) => num(activity[p].achievements)} />
        <ColumnChart
          className="h-44"
          kind="achievements"
          label={`Conquistas desbloqueadas ${text(unlocks)}`}
          rows={activity[unlocks].bars.map((b) => ({ label: b.label, detail: b.detail, value: b.achievements }))}
        />
      </section>
      <section aria-labelledby="g-horas">
        <h2 id="g-horas" className="display mb-4 text-lg">
          Horas jogadas
        </h2>
        <Totals title="Horas" value={time} onChange={setTime} format={minutes} />
        {hasTime ? (
          <ColumnChart
            className="h-44"
            kind="minutes"
            label={`Tempo de jogo ${text(time)}`}
            rows={activity[time].bars.map((b) => ({ label: b.label, detail: b.detail, value: b.minutes }))}
          />
        ) : (
          <p className="rounded-lg border border-dashed border-edge px-4 py-6 text-sm text-ink-2">
            A Steam não guarda suas sessões antigas, então a contagem começa agora. Jogue um pouco e a primeira barra aparece aqui.
          </p>
        )}
        {hoursNote && <p className="mt-2 text-sm text-ink-2">{hoursNote}</p>}
      </section>
    </div>
  );
}
