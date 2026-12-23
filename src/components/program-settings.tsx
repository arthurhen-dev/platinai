"use client";

import { useSyncExternalStore } from "react";
import { Button } from "./ui/button";

const never = () => () => {};

/** Dentro do programa, abre as configurações dele: atalhos, avisos e início com o Windows. */
export function ProgramSettings() {
  const inside = useSyncExternalStore(never, () => Boolean(window.platifyApp), () => false);
  if (!inside) return null;
  return (
    <Button className="mt-4" onClick={() => window.platifyApp?.settings()}>
      Atalhos, avisos e atualização
    </Button>
  );
}
