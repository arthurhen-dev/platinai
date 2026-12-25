"use client";

import { Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";

/** A Steam leva alguns segundos para mostrar algo: até lá, outro clique abriria o jogo duas vezes. */
const OPENING = 6000;

/** Abre o jogo pela Steam. Só na janela do programa: o celular não tem como. */
export function PlayButton({ appId, name }: { appId: number; name: string }) {
  const [opening, setOpening] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const play = async () => {
    if (opening) return;
    setOpening(true);
    timer.current = window.setTimeout(() => setOpening(false), OPENING);
    const result = await window.platifyApp?.play(appId).catch(() => null);
    if (result && !result.error) return;
    clearTimeout(timer.current);
    setOpening(false);
    toast.error(result?.error ?? "Não foi possível abrir o jogo. Tente novamente.");
  };
  return (
    // aria-disabled, e não disabled: desligado de verdade, ele perderia o foco do controle.
    <Button data-first variant="primary" aria-label={`Jogar ${name}`} aria-disabled={opening} onClick={play} className="min-w-28">
      <Play className="fill-current" /> {opening ? "Abrindo" : "Jogar"}
    </Button>
  );
}
