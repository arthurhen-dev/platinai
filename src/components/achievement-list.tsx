"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { date, rarity, time } from "@/lib/format";
import { missableSearch } from "@/lib/links";
import { matches } from "@/lib/text";
import type { Achievement } from "@/lib/types";
import { describe } from "@/lib/describe";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./art";
import { useSkin } from "./skin";
import { AchievementTags, Deadline } from "./tags";
import { FocusToggle } from "./toggles";
import { Input, Select } from "./ui/field";
import { useUrl, useUrlText } from "./use-url";

const FILTERS = [
  { id: "locked", label: "Faltam", test: (a: Achievement) => !a.unlocked },
  { id: "unlocked", label: "Desbloqueadas", test: (a: Achievement) => a.unlocked },
  { id: "all", label: "Todas", test: () => true },
  { id: "hidden", label: "Ocultas", test: (a: Achievement) => a.hidden },
  { id: "missable", label: "Perdíveis", test: (a: Achievement) => a.missable === true },
  { id: "online", label: "Online ou cooperativas", test: (a: Achievement) => a.online },
  { id: "collectible", label: "Colecionáveis", test: (a: Achievement) => a.category === "collectible" },
  { id: "challenge", label: "Desafios", test: (a: Achievement) => a.category === "challenge" },
] as const;
/** Ordens da lista, no tema Vapor. Sem escolha, o que falta vem antes, da mais comum à mais rara. */
const ORDERS = [
  { id: "", label: "Mais comuns primeiro" },
  { id: "raras", label: "Mais raras primeiro" },
  { id: "recentes", label: "Desbloqueio recente" },
  { id: "nome", label: "Ordem alfabética" },
] as const;
type OrderId = (typeof ORDERS)[number]["id"];
function compare(order: OrderId) {
  return (a: Achievement, b: Achievement) => {
    if (order === "nome") return a.name.localeCompare(b.name, "pt-BR");
    if (order === "raras") return (a.percent ?? 101) - (b.percent ?? 101) || a.position - b.position;
    if (order === "recentes") return (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? "") || Number(b.unlocked) - Number(a.unlocked) || a.position - b.position;
    return Number(a.unlocked) - Number(b.unlocked) || (a.unlocked ? (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? "") : (b.percent ?? -1) - (a.percent ?? -1)) || a.position - b.position;
  };
}
type FilterId = (typeof FILTERS)[number]["id"];

export function AchievementRow({ a, base, dense, active }: { a: Achievement; base: string | null; dense?: boolean; active?: string | null }) {
  return (
    <li data-linha className="conquista group relative flex items-start gap-4 border-b border-line py-5 hover:bg-panel sm:px-2">
      <AchievementIcon achievement={a} className={dense ? "size-10" : undefined} />
      <div className="min-w-0 flex-1">
        {base ? (
          <Link href={`${base}/${a.appId}/${encodeURIComponent(a.apiName)}`} data-estica className="font-medium after:absolute after:inset-0">
            {a.name}
          </Link>
        ) : (
          <span className="font-medium">{a.name}</span>
        )}
        <p className="leitura mt-1 text-sm text-ink-2">{describe(a)}</p>
        {a.how && !a.unlocked && (
          <p className="mt-3 leitura line-clamp-2 border-l-2 border-blue pl-3 text-sm">
            <span className="sr-only">Como desbloquear: </span>
            {a.how}
          </p>
        )}
        {a.missable && a.missableWhen && !a.unlocked && <Deadline>{a.missableWhen}</Deadline>}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <AchievementTags a={a} />
          <span className="nums text-xs text-ink-3">
            {a.percent !== null && `${rarity(a.percent)} dos jogadores`}
          </span>
        </div>
      </div>
      <div className="relative z-10 flex shrink-0 items-center self-center">
        {a.unlocked ? (
          <span className="text-right text-xs leading-tight text-done-2">
            Desbloqueada
            {a.unlockedAt && <span className="nums mt-0.5 block text-ink-2">{date(a.unlockedAt)}<span className="block">às {time(a.unlockedAt)}</span></span>}
          </span>
        ) : base === null ? null : (
          <FocusToggle appId={a.appId} apiName={a.apiName} name={a.name} active={active === a.apiName} compact />
        )}
      </div>
    </li>
  );
}

export function AchievementList({
  achievements,
  gameName,
  base = "/jogo",
  initial,
  dense,
  active,
}: {
  achievements: Achievement[];
  gameName: string;
  /** null = jogo fora da biblioteca: a lista só mostra */
  base?: string | null;
  /** Sem escolha, abre no que falta; em um jogo completo, em tudo */
  initial?: FilterId;
  dense?: boolean;
  /** Conquista que aparece no jogo agora */
  active?: string | null;
}) {
  const [params, set] = useUrl();
  const filter: FilterId = FILTERS.find((f) => f.id === params.get("filtro"))?.id ?? initial ?? (base !== null && achievements.some((a) => !a.unlocked) ? "locked" : "all");
  const [query, setQuery] = useUrlText("busca");
  const desk = useSkin() === "vapor";
  const order: OrderId = (desk && ORDERS.find((o) => o.id === params.get("ordem"))?.id) || "";
  // Zero só quer dizer "nenhuma" quando alguém pesquisou o jogo: a Steam não informa quais dá para perder.
  const known = achievements.some((a) => a.missable !== null);
  const whole = achievements.every((a) => a.missable !== null);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, achievements.filter(f.test).length])), [achievements]);
  const shown = useMemo(() => {
    const test = FILTERS.find((f) => f.id === filter)!.test;
    return achievements
      .filter((a) => test(a) && matches(`${a.name} ${a.description ?? ""} ${a.how ?? ""} ${a.original?.name ?? ""}`, query))
      .sort(compare(order));
  }, [achievements, filter, query, order]);

  return (
    <div className={dense ? undefined : desk ? "@container" : "lista"}>
      <div className={cn("flex flex-col gap-4", !dense && (desk ? "@min-[77rem]:flex-row @min-[77rem]:items-center @min-[77rem]:justify-between" : "xl:flex-row xl:items-center xl:justify-between"))}>
        <div className={cn("scroll-hide -mx-4 flex gap-2 overflow-x-auto px-4", dense ? "-my-4 py-4" : "sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0")} role="group" aria-label="Filtrar conquistas">
          {FILTERS.filter((f) => f.id === filter || f.id === "all" || f.id === "missable" || counts[f.id] > 0).map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => set({ filtro: f.id })}
              className="chip nums"
            >
              {f.label} <span className={filter === f.id ? "" : "text-ink-3"}>{f.id === "missable" && !known ? "?" : counts[f.id]}</span>
            </button>
          ))}
        </div>
        <div className={desk ? "flex shrink-0 gap-3 max-sm:flex-col" : "contents"}>
          <label className={cn("relative block", desk ? "sm:w-64" : "xl:w-64")}>
            <span className="sr-only">Buscar conquista</span>
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar conquista" className="pl-10" type="search" />
          </label>
          {desk && (
            <Select aria-label="Ordenar por" wrap="sm:w-52" value={order} onChange={(e) => set({ ordem: e.target.value })}>
              {ORDERS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </div>
      </div>
      {!desk && filter === "locked" && shown.length > 1 && <p className="mt-6 text-sm text-ink-2">Ordenadas da mais comum à mais rara.</p>}
      {filter === "missable" && (
        <p className="leitura mt-6 border-l-2 border-rose pl-3 text-sm text-ink-2">
          {!known
            ? "Não há informações sobre conquistas perdíveis neste jogo."
            : shown.length
              ? `${shown.length === 1 ? "Esta conquista pode ser perdida." : "Estas conquistas podem ser perdidas."}${whole ? "" : " A lista pode estar incompleta."}`
              : whole
                ? "Nenhuma conquista deste jogo pode ser perdida."
                : "Nenhuma conquista perdível confirmada."}{" "}
          {!whole && (
            <a className="text-ink underline underline-offset-3" href={missableSearch(gameName)} target="_blank" rel="noreferrer">
              Pesquisar na internet
            </a>
          )}
          {base !== null && !known && " Para registrar uma, abra a conquista e selecione “Alterar tipo”."}
        </p>
      )}
      {shown.length ? (
        <ul className="mt-5 border-t border-line">
          {shown.map((a) => (
            <AchievementRow key={a.apiName} a={a} base={base} dense={dense} active={active} />
          ))}
        </ul>
      ) : (
        (query || filter !== "missable") && <p className="mt-6 text-ink-2">{query ? `Nenhum resultado para “${query}” neste filtro.` : "Nenhuma conquista neste filtro."}</p>
      )}
    </div>
  );
}
