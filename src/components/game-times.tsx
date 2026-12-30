import { hours } from "@/lib/format";

/** Linha embaixo do nome do jogo: o que se sabe do tempo dele. A platina vem do roteiro pesquisado. */
export function GameTimes({ estHours, children }: { estHours?: number | null; children?: React.ReactNode }) {
  if (!estHours && !children) return null;
  return (
    <p className="nums mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-ink-2">
      {children}
      {estHours ? <span>Platina em cerca de {hours(estHours * 60)}</span> : null}
    </p>
  );
}
