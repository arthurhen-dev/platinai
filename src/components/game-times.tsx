import { ExternalLink } from "lucide-react";
import { hours } from "@/lib/format";
import { timeHref } from "@/lib/links";

/** Linha embaixo do nome do jogo: o que se sabe do tempo dele e a pesquisa no HowLongToBeat. */
export function GameTimes({ name, estHours, children }: { name: string; estHours?: number | null; children?: React.ReactNode }) {
  return (
    <p className="nums mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-ink-2">
      {children}
      {estHours ? <span>Platina em cerca de {hours(estHours * 60)}</span> : null}
      <a href={timeHref(name)} target="_blank" rel="noreferrer" aria-label={`Tempo de ${name} no HowLongToBeat`} className="inline-flex items-center gap-1.5 rounded-sm text-ink underline underline-offset-3">
        HowLongToBeat <ExternalLink className="size-3.5" aria-hidden="true" />
      </a>
    </p>
  );
}
