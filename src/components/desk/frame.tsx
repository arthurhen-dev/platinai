"use client";

import { ArrowLeft, ChevronRight, PanelLeftClose, PanelLeftOpen, RefreshCw } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { gameHref } from "@/lib/links";
import { SIDE_COOKIE } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { WideCover } from "../art";
import { Beta } from "../beta";
import { useBack } from "../back-button";
import { Clock, ProfileMenu } from "../console/chrome";
import { Mark } from "../logo";
import { ITEMS, type Me, TABS, useActive } from "../nav";
import { useSync } from "../sync";
import { remember } from "../theme-picker";
import { Bell, type Unlock } from "./bell";
import { useCrumb } from "./crumb";
import { DeskSearch } from "./search";
import { Tip } from "./tip";

/** O que o menu e a busca precisam saber de cada jogo. */
export interface SlimGame {
  appId: number;
  name: string;
  /** null: conquistas ainda não lidas, ou jogo sem conquistas */
  percent: number | null;
}
export interface DeskData {
  games: SlimGame[];
  recent: (SlimGame & { headerUrl: string | null })[];
  counts: { games: number; list: number; platinums: number; started: number; untouched: number };
  unlocks: Unlock[];
  /** Menu recolhido, na tela grande */
  compact: boolean;
}

const COUNTS: Record<string, keyof DeskData["counts"]> = { "/biblioteca": "games", "/jornada": "list", "/concluidos": "platinums" };
const FILTERS = [
  { id: "completed", label: "Platinados", count: "platinums" },
  { id: "in_progress", label: "Iniciados", count: "started" },
  { id: "not_started", label: "Não iniciados", count: "untouched" },
] as const;

const WIDE = "(min-width: 64rem)";

/** Moldura do tema Vapor: menu lateral fixo e barra superior, tudo em cor sólida. No celular, o menu vira a barra de baixo. */
export function DeskFrame({ me, data, children }: { me: Me; data: DeskData; children: React.ReactNode }) {
  const [compact, setCompact] = useState(data.compact);
  /** Em tela média o menu abre por cima do conteúdo, e só até a pessoa escolher. */
  const [over, setOver] = useState(false);
  const path = usePathname();
  const [at, setAt] = useState(path);
  if (at !== path) {
    setAt(path);
    setOver(false);
  }
  const toggle = () => {
    if (!matchMedia(WIDE).matches) return setOver(!over);
    setCompact(!compact);
    remember(SIDE_COOKIE, compact ? "larga" : "curta");
  };
  useEffect(() => {
    if (!over) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOver(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [over]);
  return (
    <div data-mesa={compact ? "curta" : "larga"}>
      <Sidebar data={data} open={!compact} over={over} toggle={toggle} />
      {over && <button type="button" tabIndex={-1} aria-label="Fechar menu" onClick={() => setOver(false)} className="fixed inset-0 z-30 bg-black/50 max-sm:hidden lg:hidden" />}
      <Bar me={me} data={data} />
      {children}
      <Tabs />
    </div>
  );
}

function Sidebar({ data, open, over, toggle }: { data: DeskData; open: boolean; over: boolean; toggle: () => void }) {
  const active = useActive();
  const path = usePathname();
  const filter = useSearchParams().get("filtro");
  const box = useRef<HTMLElement>(null);
  // Com o nome escrito ao lado, a dica repetiria.
  const narrow = () => (box.current?.offsetWidth ?? 0) < 160;
  const library = active(ITEMS[1]);

  const link = (item: (typeof ITEMS)[number]) => {
    const on = active(item);
    const count = COUNTS[item.href] && data.counts[COUNTS[item.href]];
    return (
      <li key={item.href}>
        <Tip label={item.label} side="right" when={narrow}>
          <Link href={item.href} aria-label={item.label} aria-current={on ? "page" : undefined} className="desk-item">
            <item.icon className="size-[1.125rem] shrink-0" aria-hidden="true" />
            <span className="desk-label min-w-0 flex-1 truncate">{item.label}</span>
            {item.beta && <Beta className="desk-label" />}
            {count ? <span className="desk-label nums text-xs font-normal text-ink-3">{count}</span> : null}
          </Link>
        </Tip>
        {item.href === "/biblioteca" && library && (
          <ul className="desk-label mb-1 ml-[1.3125rem] mt-0.5 border-l border-line pl-2" aria-label="Filtros da biblioteca">
            {FILTERS.filter((f) => data.counts[f.count] > 0).map((f) => (
              <li key={f.id}>
                <Link href={`/biblioteca?filtro=${f.id}`} aria-current={path === "/biblioteca" && filter === f.id ? "true" : undefined} className="desk-item desk-sub">
                  <span className="min-w-0 flex-1 truncate">{f.label}</span>
                  <span className="nums text-xs text-ink-3">{data.counts[f.count]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <aside ref={box} data-fixed data-aberta={over || undefined} className="desk-side fixed bottom-0 left-0 top-(--top) z-40 flex flex-col border-r border-line max-sm:hidden">
      <div className="desk-drag flex h-(--barra) shrink-0 items-center border-b border-line px-[0.8125rem]">
        <Link href="/painel" aria-label="Platin.ai, início" className="flex min-w-0 items-center gap-3 rounded-sm">
          <Mark className="size-[1.875rem] shrink-0 p-0.5" />
          <span className="desk-label truncate text-lg font-semibold tracking-tight">Platin.ai</span>
        </Link>
      </div>
      <nav aria-label="Principal" className="scroll-hide -mr-4 min-h-0 flex-1 overflow-y-auto py-3 pl-2 pr-6">
        <Group title="Jogos">{TABS.map(link)}</Group>
        <Group title="Conta">{ITEMS.slice(TABS.length).map(link)}</Group>
        {data.recent.length > 0 && (
          <Group title="Jogados recentemente" className="desk-label">
            {data.recent.map((g) => {
              const here = path === gameHref(g.appId) || path.startsWith(`${gameHref(g.appId)}/`);
              return (
                <li key={g.appId}>
                  <Link href={gameHref(g.appId)} aria-current={here ? "true" : undefined} className="desk-item desk-sub">
                    <WideCover game={g} className="w-8 shrink-0 rounded-[2px]" />
                    <span className="min-w-0 flex-1 truncate">{g.name}</span>
                    {g.percent !== null && <span className="nums text-xs text-ink-3">{g.percent}%</span>}
                  </Link>
                </li>
              );
            })}
          </Group>
        )}
      </nav>
      <div className="shrink-0 border-t border-line p-2">
        <Tip label="Expandir menu" side="right" when={narrow}>
          <button type="button" onClick={toggle} aria-expanded={over || open} className="desk-item w-full">
            <span className="desk-label contents">
              <PanelLeftClose className="size-[1.125rem] shrink-0" aria-hidden="true" />
              <span className="flex-1 text-left">Recolher menu</span>
            </span>
            <span className="desk-short">
              <PanelLeftOpen className="size-[1.125rem]" aria-hidden="true" />
              <span className="sr-only">Expandir menu</span>
            </span>
          </button>
        </Tip>
      </div>
    </aside>
  );
}

function Group({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("desk-group", className)}>
      <h2 className="desk-label px-3 pb-1.5 text-[0.6875rem] font-medium text-ink-3">{title}</h2>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5">{children}</ul>
    </section>
  );
}

function useCrumbs(games: SlimGame[]) {
  const path = usePathname();
  const title = useCrumb();
  const [area, appId, apiName] = path.split("/").filter(Boolean);
  if (area === "jogo" && appId) {
    const name = games.find((g) => String(g.appId) === appId)?.name ?? "Jogo";
    return [{ label: "Biblioteca", href: "/biblioteca" }, { label: name, href: apiName ? gameHref(Number(appId)) : undefined }, ...(apiName ? [{ label: title || "Conquista", href: undefined }] : [])];
  }
  if (area === "explorar" && appId) return [{ label: "Explorar", href: "/explorar" }, { label: title || "Jogo", href: undefined }];
  return [];
}

const tool = "desk-tool grid size-9 shrink-0 place-items-center rounded-control text-ink-2 pointer-coarse:size-11";

function Bar({ me, data }: { me: Me; data: DeskData }) {
  const back = useBack();
  const crumbs = useCrumbs(data.games);
  const { running, done, total, mode, start } = useSync();
  const deep = crumbs.length > 0;
  return (
    <header data-fixed className="desk-bar desk-drag fixed right-0 top-(--top) z-30 flex items-center gap-3 border-b border-line">
      {deep ? (
        <Tip label="Voltar">
          <button type="button" aria-label="Voltar" onClick={back} className={cn(tool, "-mr-1 -ml-1.5")}>
            <ArrowLeft className="size-[1.125rem]" aria-hidden="true" />
          </button>
        </Tip>
      ) : (
        <Link href="/painel" aria-label="Platin.ai, início" className="shrink-0 sm:hidden">
          <Mark className="size-7" />
        </Link>
      )}
      {deep && (
        <nav aria-label="Localização" className="min-w-0 max-sm:hidden">
          <ol className="flex min-w-0 items-center gap-1.5 text-sm">
            {crumbs.map((c, i) => (
              <li key={i} className={cn("flex items-center gap-1.5", i === crumbs.length - 1 ? "min-w-0" : "shrink-0 max-lg:last:min-w-0")}>
                {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-ink-3" aria-hidden="true" />}
                {c.href ? (
                  <Link href={c.href} className="max-w-[16rem] truncate rounded-sm text-ink-2 hover:text-ink hover:underline hover:underline-offset-4">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="truncate font-medium">
                    {c.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <DeskSearch games={data.games} className={cn("min-w-0 flex-1 sm:max-w-[24rem]", deep && "sm:ml-auto sm:max-w-[18rem]")} />
      <div className={cn("flex shrink-0 items-center gap-1", !deep && "sm:ml-auto")}>
        {mode !== "demo" && (
          <Tip label={running ? "Atualizando jogos" : "Atualizar jogos"}>
            <button type="button" aria-label={running ? "Atualizando jogos" : "Atualizar jogos"} aria-disabled={running} onClick={() => !running && start()} className={cn(tool, "max-sm:hidden", running && total > 0 && "flex w-auto gap-2 px-2.5")}>
              <RefreshCw className={cn("size-[1.125rem]", running && "animate-spin")} aria-hidden="true" />
              {running && total > 0 && (
                <span className="nums text-xs">
                  {done} de {total}
                </span>
              )}
            </button>
          </Tip>
        )}
        <Bell unlocks={data.unlocks} className={tool} />
        <Clock className="mx-2 min-w-0 text-sm font-medium max-md:hidden" />
        <ProfileMenu me={me} className="shrink-0 rounded-sm max-sm:ml-1" />
      </div>
    </header>
  );
}

/** Celular: as cinco telas principais, embaixo. */
function Tabs() {
  const active = useActive();
  return (
    <nav data-fixed aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] sm:hidden">
      <ul className="grid grid-cols-5">
        {TABS.map((item) => {
          const on = active(item);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={on ? "page" : undefined} className={cn("relative flex h-14 flex-col items-center justify-center gap-1 text-xs transition-colors duration-150", on ? "bg-blue-deep font-semibold text-ink" : "text-ink-2")}>
                {on && <span className="absolute inset-x-0 top-0 h-0.5 bg-blue" aria-hidden="true" />}
                <item.icon className="size-5" aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
