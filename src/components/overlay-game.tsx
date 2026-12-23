"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { hours, plural, rarity } from "@/lib/format";
import { matches } from "@/lib/text";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./art";
import { useLive } from "./overlay-live";
import { Input } from "./ui/field";

export interface MissingItem {
  apiName: string;
  name: string;
  iconUrl: string | null;
  iconGrayUrl: string | null;
  percent: number | null;
  missable: boolean;
  active: boolean;
}

/** Coluna esquerda: tudo que falta, a um clique. Some quando a mesma lista já ocupa o centro. */
export function MissingList({ appId, items, hasGuide }: { appId: number; items: MissingItem[]; hasGuide: boolean }) {
  const path = usePathname();
  const tab = useSearchParams().get("aba") ?? (hasGuide ? "roteiro" : "faltam");
  const [query, setQuery] = useState("");
  const shown = items.filter((i) => matches(i.name, query));
  if (tab === "faltam" && path === `/overlay/${appId}`) return null;
  return (
    <aside className="hidden w-72 shrink-0 flex-col border-r border-line lg:flex" aria-label="Conquistas que faltam">
      <div className="px-3 pb-2 pt-3">
        <h2 className="nums mb-2 px-1 font-medium">{plural(items.length, "conquista falta", "conquistas faltam")}</h2>
        {items.length > 8 && (
          <label className="relative block">
            <span className="sr-only">Buscar conquista</span>
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" className="h-9 pl-9" />
          </label>
        )}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
        {shown.map((i) => {
          const href = `/overlay/${appId}/${encodeURIComponent(i.apiName)}`;
          const on = path === href;
          return (
            <li key={i.apiName}>
              <Link href={href} aria-current={on ? "page" : undefined} className={cn("flex items-center gap-3 rounded-md px-2 py-2", on ? "bg-cta text-on-cta" : "hover:bg-raise")}>
                <AchievementIcon achievement={{ ...i, unlocked: false }} className="size-9" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{i.name}</span>
                  <span className={cn("nums block truncate text-xs", on ? "text-on-cta" : i.missable ? "text-rose" : "text-ink-2")}>
                    {i.active ? "Aparecendo no jogo" : i.missable ? "Dá para perder" : i.percent !== null ? `${rarity(i.percent)} dos jogadores` : "Raridade desconhecida"}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-2 py-3 text-sm text-ink-2">Nenhuma com “{query}”.</li>}
      </ul>
    </aside>
  );
}

function useMinutes(startedAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return startedAt ? Math.max(0, Math.floor((now - Date.parse(startedAt)) / 60_000)) : null;
}

/** Coluna direita: a sessão de agora, no estilo dos trackers. */
export function SessionPanel({
  appId,
  playtimeMinutes,
  weekMinutes,
  weekUnlocks,
  latest,
}: {
  appId: number;
  playtimeMinutes: number;
  weekMinutes: number;
  weekUnlocks: number;
  latest: { apiName: string; name: string; iconUrl: string | null }[];
}) {
  const live = useLive();
  const playing = live.appId === appId;
  const minutes = useMinutes(playing ? live.startedAt : null);
  const now = playing ? live.unlocks : [];
  const list = now.length ? now : latest;
  return (
    <aside className="hidden w-64 shrink-0 overflow-y-auto border-l border-line p-4 xl:block" aria-label="Sua sessão">
      <h2 className="font-medium">{playing ? "Esta sessão" : "Este jogo não está aberto"}</h2>
      {playing && (
        <dl className="mt-3 grid grid-cols-2 divide-x divide-line overflow-hidden rounded-md border border-line">
          <Stat label="de jogo" value={minutes === null ? "–" : hours(minutes)} />
          <Stat label={now.length === 1 ? "conquista" : "conquistas"} value={String(now.length)} strong={now.length > 0} />
        </dl>
      )}
      <h3 className="mt-6 text-sm font-medium">Nos últimos 7 dias</h3>
      <dl className="mt-2 grid grid-cols-2 divide-x divide-line overflow-hidden rounded-md border border-line">
        <Stat label="de jogo" value={hours(weekMinutes)} />
        <Stat label={weekUnlocks === 1 ? "conquista" : "conquistas"} value={String(weekUnlocks)} />
      </dl>
      <p className="nums mt-3 text-sm text-ink-2">{hours(playtimeMinutes)} no total, segundo a Steam.</p>
      {list.length > 0 && (
        <>
          <h3 className="mb-1 mt-6 text-sm font-medium">{now.length ? "Saíram agora" : "Últimas que você fez"}</h3>
          <ul>
            {list.slice(0, 5).map((u) => (
              <li key={u.apiName}>
                <Link href={`/overlay/${appId}/${encodeURIComponent(u.apiName)}`} className="flex min-h-11 items-center gap-3 rounded-md hover:bg-raise">
                  <AchievementIcon achievement={u} className="size-8" />
                  <span className="min-w-0 flex-1 truncate text-sm">{u.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex flex-col-reverse justify-end px-3 py-2.5", strong ? "bg-cta text-on-cta" : "bg-panel")}>
      <dt className={cn("text-xs", strong ? "text-on-cta" : "text-ink-2")}>{label}</dt>
      <dd className="display nums whitespace-nowrap text-xl">{value}</dd>
    </div>
  );
}
