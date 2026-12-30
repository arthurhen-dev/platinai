import { ExternalLink } from "lucide-react";
import { hours } from "@/lib/format";
import { timeHref } from "@/lib/links";

/**
 * Embaixo do nome do jogo: tempo da história e da platina.
 * O HowLongToBeat não tem API aberta e recusa leitura automática: o que o app não sabe abre a pesquisa do site.
 */
export function GameTimes({ name, estHours, children }: { name: string; estHours?: number | null; children?: React.ReactNode }) {
  const look = (what: string) => (
    <a href={timeHref(name)} target="_blank" rel="noreferrer" aria-label={`${what} de ${name}: consultar no HowLongToBeat`} className="inline-flex items-center gap-1.5 rounded-sm text-ink underline underline-offset-3">
      HowLongToBeat <ExternalLink className="size-3.5" aria-hidden="true" />
    </a>
  );
  return (
    <div className="mt-2 text-ink-2">
      {children && <p className="nums flex flex-wrap items-center gap-x-6 gap-y-1">{children}</p>}
      <dl className="nums mt-4 flex flex-wrap gap-x-8 gap-y-3">
        <div>
          <dt className="text-xs">História</dt>
          <dd className="mt-0.5">{look("Tempo da história")}</dd>
        </div>
        <div>
          <dt className="text-xs">Platina</dt>
          <dd className="mt-0.5">{estHours ? <span className="font-medium text-ink">Cerca de {hours(estHours * 60)}</span> : look("Tempo da platina")}</dd>
        </div>
      </dl>
    </div>
  );
}
