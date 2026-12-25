"use client";

import { Check, ListPlus, MonitorCheck, MonitorPlay } from "lucide-react";
import { addToJourney, removeFromJourney, restoreJourney, setFocus } from "@/app/actions";
import type { JourneyEntry } from "@/lib/types";
import { useDesktop } from "./desktop";
import { Button } from "./ui/button";
import { undoable, useAction } from "./use-action";

/** Uma conquista por jogo aparece no cartão fixado do PC. Escolher outra troca a anterior. */
export function FocusToggle({ appId, apiName, name, active, compact, quiet }: { appId: number; apiName: string; name: string; active: boolean; /** Só o ícone */ compact?: boolean; /** Já há um botão principal na mesma tela */ quiet?: boolean }) {
  const [pending, run] = useAction();
  const pin = useDesktop()?.shortcuts.pin ?? "Shift+F2";
  const label = active ? "Parar de mostrar no jogo" : "Mostrar no jogo";
  return (
    <Button
      variant={compact || quiet || active ? "outline" : "primary"}
      size={compact ? "icon" : "md"}
      aria-label={`${label}: ${name}`}
      title={label}
      disabled={pending}
      onClick={() => run(() => setFocus({ appId, apiName: active ? null : apiName }), active ? "Não aparece mais no jogo." : `Escolhida. No PC, aperte ${pin} durante o jogo para ver.`)}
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
      title="Tirar da sua lista"
      disabled={pending}
      onClick={() =>
        run(
          () => removeFromJourney(appId),
          () => undoable("Tirado da sua lista.", () => restoreJourney({ appId, priority: entry.priority, targetDate: entry.targetDate, compact: entry.compact, order: journey.map((j) => j.appId) })),
        )
      }
    >
      <Check /> Na sua lista
    </Button>
  ) : (
    <Button data-lista variant={second ? "outline" : "primary"} disabled={pending} onClick={() => run(() => addToJourney(appId), "Adicionado à sua lista.")}>
      <ListPlus /> Quero platinar
    </Button>
  );
}
