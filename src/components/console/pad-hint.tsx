"use client";

import { createContext, useContext } from "react";
import type { Pad } from "@/lib/controle";
import { PadButton } from "./buttons";

/** O controle que vale agora, ou null sem nenhum ligado. */
export const CurrentPad = createContext<Pad | null>(null);

/** Botão desenhado ao lado do que ele faz. Só aparece com o controle em uso (globals.css). */
export function PadHint({ button }: { button: React.ComponentProps<typeof PadButton>["button"] }) {
  const pad = useContext(CurrentPad);
  return (
    pad && (
      <span className="so-controle inline-flex">
        <PadButton pad={pad} button={button} />
      </span>
    )
  );
}
