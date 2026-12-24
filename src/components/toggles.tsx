"use client";

import { Check, ListPlus, MonitorCheck, MonitorPlay } from "lucide-react";
import { addToJourney, removeFromJourney, setFocus } from "@/app/actions";
import { useDesktop } from "./desktop";
import { Button } from "./ui/button";
import { useAction } from "./use-action";

/** Uma conquista por jogo aparece no cartão fixado do PC. Escolher outra troca a anterior. */
export function FocusToggle({ appId, apiName, name, active, compact }: { appId: number; apiName: string; name: string; active: boolean; compact?: boolean }) {
  const [pending, run] = useAction();
  const pin = useDesktop()?.shortcuts.pin ?? "Shift+F2";
  const label = active ? "Parar de mostrar no jogo" : "Mostrar no jogo";
  return (
    <Button
      variant={compact || active ? "outline" : "primary"}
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

export function JourneyToggle({ appId, inJourney, second }: { appId: number; inJourney: boolean; /** Já há um botão principal ao lado */ second?: boolean }) {
  const [pending, run] = useAction();
  return inJourney ? (
    <Button data-lista disabled={pending} onClick={() => run(() => removeFromJourney(appId), "Tirado da sua lista.")}>
      <Check /> Na sua lista
    </Button>
  ) : (
    <Button data-lista variant={second ? "outline" : "primary"} disabled={pending} onClick={() => run(() => addToJourney(appId), "Adicionado à sua lista.")}>
      <ListPlus /> Quero platinar
    </Button>
  );
}
