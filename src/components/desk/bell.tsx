"use client";

import { Bell as BellIcon, Settings } from "lucide-react";
import Link from "next/link";
import { DropdownMenu as M } from "radix-ui";
import { useEffect, useSyncExternalStore } from "react";
import { ago } from "@/lib/format";
import { achievementHref } from "@/lib/links";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "../art";
import { Tip } from "./tip";

export interface Unlock {
  appId: number;
  apiName: string;
  name: string;
  iconUrl: string | null;
  gameName: string;
  unlockedAt: string | null;
}

/** Até onde a pessoa já viu, neste aparelho. */
const SEEN = "platin_sino";
const watchers = new Set<() => void>();
const watch = (notify: () => void) => {
  watchers.add(notify);
  return () => void watchers.delete(notify);
};
/** null: primeira vez, ou sem acesso ao que fica guardado. Nada conta como novo. */
const read = () => {
  try {
    return localStorage.getItem(SEEN);
  } catch {
    return null;
  }
};
function mark(at: string) {
  try {
    localStorage.setItem(SEEN, at);
  } catch {}
  for (const notify of watchers) notify();
}

/** Conquistas desbloqueadas há pouco. O ponto azul indica o que ainda não foi visto. */
export function Bell({ unlocks, className }: { unlocks: Unlock[]; className?: string }) {
  const newest = unlocks[0]?.unlockedAt ?? "";
  const seen = useSyncExternalStore(watch, read, () => null);
  // Na primeira abertura, o que já estava desbloqueado não é novidade.
  useEffect(() => {
    if (read() === null) mark(newest);
  }, [newest]);
  const fresh = seen === null ? 0 : unlocks.filter((u) => (u.unlockedAt ?? "") > seen).length;
  return (
    <M.Root modal={false} onOpenChange={(open) => !open && newest && mark(newest)}>
      <Tip label="Notificações">
        <M.Trigger aria-label={fresh ? `Notificações, ${fresh} ${fresh === 1 ? "nova" : "novas"}` : "Notificações"} className={cn(className, "relative")}>
          <BellIcon className="size-[1.125rem]" aria-hidden="true" />
          {fresh > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-blue ring-2 ring-[#1b2838]" aria-hidden="true" />}
        </M.Trigger>
      </Tip>
      <M.Portal>
        <M.Content align="end" sideOffset={8} collisionPadding={12} className="menu-in z-50 w-80 max-w-[calc(100vw-1.5rem)] rounded-md border border-edge bg-pop shadow-[0_8px_24px_rgb(0_0_0/0.4)]">
          <M.Label className="border-b border-line px-4 py-3 text-base font-semibold">Notificações</M.Label>
          {unlocks.length ? (
            <div className="max-h-[min(24rem,60dvh)] overflow-y-auto p-1">
              {unlocks.map((u) => (
                <M.Item key={`${u.appId}/${u.apiName}`} asChild>
                  <Link href={achievementHref(u.appId, u.apiName)} className="flex items-center gap-3 rounded-sm px-3 py-2.5 outline-none data-highlighted:bg-raise">
                    <AchievementIcon achievement={u} className="size-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{u.name}</span>
                      <span className="block truncate text-xs text-ink-2">{u.gameName}</span>
                    </span>
                    <span className="nums flex shrink-0 items-center gap-1.5 text-xs text-ink-2">
                      {u.unlockedAt && ago(u.unlockedAt)}
                      {seen !== null && (u.unlockedAt ?? "") > seen && <span className="size-1.5 rounded-full bg-blue" aria-label="Nova" />}
                    </span>
                  </Link>
                </M.Item>
              ))}
            </div>
          ) : (
            <p className="px-3 py-6 text-center text-sm text-ink-2">Nenhuma notificação.</p>
          )}
          <div className="border-t border-line p-1">
            <M.Item asChild>
              <Link href="/configuracoes" className="flex h-9 items-center gap-2 rounded-sm px-3 text-sm text-ink-2 outline-none data-highlighted:bg-raise data-highlighted:text-ink">
                <Settings className="size-4" aria-hidden="true" /> Abrir Ajustes
              </Link>
            </M.Item>
          </div>
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
