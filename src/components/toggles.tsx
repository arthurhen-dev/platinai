"use client";

import { Check, ListPlus, MonitorCheck, MonitorPlay, X } from "lucide-react";
import { toast } from "sonner";
import { addToJourney, removeFromJourney, restoreJourney, setFocus } from "@/app/actions";
import type { JourneyEntry } from "@/lib/types";
import { useDesktop } from "./desktop";
import { Button } from "./ui/button";
import { undoable, useAction } from "./use-action";
import { useInside, useShortcuts } from "./use-program";

/** Uma conquista por jogo aparece no cartão fixado do PC. Escolher outra troca a anterior. */
export function FocusToggle({ appId, apiName, name, active, compact, quiet }: { appId: number; apiName: string; name: string; active: boolean; /** Só o ícone */ compact?: boolean; /** Já há um botão principal na mesma tela */ quiet?: boolean }) {
  const [pending, run] = useAction();
  const desk = useDesktop();
  const keys = useShortcuts();
  const pin = desk?.shortcuts.pin ?? keys.pin;
  const here = useInside() || Boolean(desk);
  const label = active ? "Ocultar no jogo" : "Mostrar no jogo";
  return (
    <Button
      variant={compact || quiet || active ? "outline" : "primary"}
      size={compact ? "icon" : "md"}
      aria-label={`${label}: ${name}`}
      title={label}
      disabled={pending}
      onClick={() =>
        run(
          () => setFocus({ appId, apiName: active ? null : apiName }),
          // O mesmo lugar para as duas mensagens: a nova troca a antiga.
          () => toast.success(active ? "Conquista removida da tela do jogo." : `Conquista fixada. ${here ? "Pressione" : "No computador, pressione"} ${pin} durante o jogo para exibir.`, { id: "fixada" }),
        )
      }
    >
      {active ? <MonitorCheck className="text-blue-ink" /> : <MonitorPlay />}
      {!compact && label}
    </Button>
  );
}

/** `journey`: a lista inteira, para devolver o jogo ao mesmo lugar quando a pessoa desfaz. */
export function JourneyToggle({ appId, journey, second }: { appId: number; journey: JourneyEntry[]; /** Já há um botão principal ao lado */ second?: boolean }) {
  const [pending, run] = useAction();
  const entry = journey.find((j) => j.appId === appId && !j.archivedAt);
  return entry ? (
    <Button
      data-lista
      aria-label="Na lista. Remover da lista"
      className="group/lista"
      disabled={pending}
      onClick={() =>
        run(
          () => removeFromJourney(appId),
          () => undoable("Jogo removido da lista.", () => restoreJourney({ appId, priority: entry.priority, targetDate: entry.targetDate, compact: entry.compact, order: journey.map((j) => j.appId) })),
        )
      }
    >
      {/* O estado e a ação dividem o mesmo lugar: a largura não muda ao passar o mouse. */}
      <span className="grid justify-items-center [&>span]:col-start-1 [&>span]:row-start-1 [&>span]:flex [&>span]:items-center [&>span]:gap-2">
        <span className="group-hover/lista:invisible group-focus-visible/lista:invisible">
          <Check /> Na lista
        </span>
        <span className="invisible group-hover/lista:visible group-focus-visible/lista:visible">
          <X /> Remover da lista
        </span>
      </span>
    </Button>
  ) : (
    <Button data-lista variant={second ? "outline" : "primary"} disabled={pending} onClick={() => run(() => addToJourney(appId), "Jogo adicionado à lista.")}>
      <ListPlus /> Quero platinar
    </Button>
  );
}
