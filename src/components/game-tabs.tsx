import Link from "next/link";
import { PadHint } from "./console/pad-hint";

const TABS = [
  { id: "roteiro", label: "Roteiro" },
  { id: "conquistas", label: "Conquistas" },
] as const;
export type GameTab = (typeof TABS)[number]["id"];
export const parseTab = (value: unknown): GameTab | undefined => TABS.find((t) => t.id === value)?.id;

/** As duas abas do jogo. No controle, LT e RT trocam entre elas. */
export function GameTabs({ base, tab }: { base: string; tab: GameTab }) {
  return (
    <div className="mb-7 flex items-center gap-2.5">
      <PadHint button="pageUp" />
      <nav data-abas className="segmented" aria-label="Seções do jogo">
        {TABS.map((t) => (
          <Link key={t.id} href={`${base}?aba=${t.id}`} scroll={false} aria-current={tab === t.id ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
      <PadHint button="pageDown" />
    </div>
  );
}
