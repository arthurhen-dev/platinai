"use client";

import { Check, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Focus } from "@/lib/focus";
import { AchievementIcon } from "./art";
import { useNextStepShortcut } from "./desktop";
import { useLive } from "./overlay-live";
import { Ring } from "./progress-bar";

/** Lê e conclui o passo da conquista em foco. undefined = ainda carregando; null = jogo fora da biblioteca. */
export function useFocus(appId: number | null, visible: boolean) {
  const { version } = useLive();
  const [focus, setFocus] = useState<Focus | null | undefined>(undefined);
  const [flash, setFlash] = useState<{ text: string; bad?: boolean } | null>(null);
  const busy = useRef(false);
  const last = useRef(0);

  const load = useCallback(async () => {
    if (!appId) return setFocus(null);
    const body = await fetch(`/api/foco?jogo=${appId}`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (body) setFocus(body.focus);
  }, [appId]);

  // Trocou de jogo: o passo do anterior não pode continuar na tela.
  const [shownFor, setShownFor] = useState(appId);
  if (shownFor !== appId) {
    setShownFor(appId);
    setFocus(undefined);
    setFlash(null);
  }

  // Relê a cada 10 segundos enquanto aparece: o celular pode ter marcado um passo.
  useEffect(() => {
    if (!visible) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca ao aparecer
    void load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [visible, load, version]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 4000);
    return () => clearTimeout(timer);
  }, [flash]);

  useNextStepShortcut(async () => {
    // Segurar a tecla não pode concluir vários passos.
    if (!appId || busy.current || Date.now() - last.current < 400) return;
    busy.current = true;
    const body = await fetch(`/api/foco?jogo=${appId}`, { method: "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    busy.current = false;
    last.current = Date.now();
    if (!body) return setFlash({ text: "Não salvou. Tente de novo.", bad: true });
    setFocus(body.focus);
    setFlash(body.done ? { text: `Feito: ${body.done}` } : { text: "Nenhum passo para concluir.", bad: true });
  });
  return { focus, flash, reload: load };
}

const hint = "rounded-sm border border-edge px-1.5 py-0.5 font-sans text-xs font-medium text-ink";

/** Cartão pequeno que fica sobre o jogo: uma conquista e um passo, legível de relance. */
export function FocusCard({ focus, flash, running, shortcuts }: { focus: Focus | null | undefined; flash: { text: string; bad?: boolean } | null; running: number | null; shortcuts: { toggle: string; pin: string; step: string } }) {
  const a = focus?.achievement;
  return (
    <div className="flex h-dvh flex-col overflow-hidden rounded-lg border border-edge glow px-4 pb-3 pt-3.5" role="status">
      {!running ? (
        <p className="my-auto text-lg font-medium">Abra um jogo pela Steam para ver o próximo passo aqui.</p>
      ) : focus === undefined ? (
        <p className="my-auto text-lg font-medium text-ink-2">Buscando o próximo passo</p>
      ) : !focus ? (
        <p className="my-auto text-lg font-medium">Ainda não temos este jogo. Atualize seus jogos no app.</p>
      ) : (
        <>
          <div className="flex items-center gap-3">
            {a ? <AchievementIcon achievement={{ ...a, unlocked: false }} className="size-10" /> : <Ring unlocked={focus.game.unlocked} total={focus.game.total} size={40} />}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{a?.name ?? focus.game.name}</p>
              <p className="nums truncate text-[0.8125rem] text-ink-2">
                {focus.game.unlocked} de {focus.game.total} em {focus.game.name}
              </p>
            </div>
            {focus.step && focus.step.total > 1 && (
              <span className="nums shrink-0 text-sm text-ink-2">
                {focus.step.index + 1} de {focus.step.total}
              </span>
            )}
          </div>
          <p className="mt-2.5 line-clamp-3 text-[1.0625rem] font-medium leading-snug">
            {flash ? (
              <span className={flash.bad ? "text-rose" : undefined}>
                {!flash.bad && <Check className="mr-1.5 inline size-5 text-blue-ink" aria-hidden="true" />}
                {flash.text}
              </span>
            ) : focus.step ? (
              focus.step.body
            ) : focus.finished ? (
              "Passos feitos! Agora falta a Steam liberar."
            ) : a ? (
              (a.description ?? "Conquista secreta. A Steam não conta como fazer.")
            ) : (
              "Platinado! Não falta mais nada."
            )}
          </p>
          <div className="mt-auto flex items-center gap-x-4 gap-y-1 text-xs text-ink-2">
            {a?.missable ? (
              <span className="flex min-w-0 items-center gap-1.5 truncate text-rose">
                <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" /> Dá para perder
              </span>
            ) : null}
            {focus.step && (
              <span className="shrink-0">
                <kbd className={hint}>{shortcuts.step}</kbd> conclui
              </span>
            )}
            <span className="shrink-0">
              <kbd className={hint}>{shortcuts.toggle}</kbd> abre
            </span>
          </div>
        </>
      )}
    </div>
  );
}
