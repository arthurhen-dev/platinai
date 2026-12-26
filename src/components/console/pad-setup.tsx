"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { type Pad, recognized, SETUP, type Setup } from "@/lib/controle";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { FaceDiamond, PadButton } from "./buttons";
import { onLearning, teach, usePadId } from "./controls";

const OPEN_EVENT = "platin:botoes";
/** Abre a janela que ensina ao app os botões do controle ligado. */
export const openPadSetup = () => dispatchEvent(new CustomEvent(OPEN_EVENT));

type Step = (typeof SETUP)[number];
/** O nome em controles de Xbox, o nome nos de PlayStation e onde fica, para quem tem números no lugar das letras. */
const NAMES: Record<Step, [string, string, string]> = {
  confirm: ["A", "Xis", "Botão de baixo"],
  back: ["B", "Bola", "Botão da direita"],
  list: ["X", "Quadrado", "Botão da esquerda"],
  search: ["Y", "Triângulo", "Botão de cima"],
  previous: ["LB", "L1", "Superior esquerdo"],
  next: ["RB", "R1", "Superior direito"],
  pageUp: ["LT", "L2", "Gatilho esquerdo"],
  pageDown: ["RT", "R2", "Gatilho direito"],
  settings: ["Back", "Select", "Central esquerdo"],
  menu: ["Start", "Start", "Central direito"],
};
const FACES = ["confirm", "back", "list", "search"] as const;
const isFace = (step: Step): step is (typeof FACES)[number] => (FACES as readonly Step[]).includes(step);

const ASKED = "platin_controle_avisado";
/** Controle que o app não conhece: oferece a configuração uma vez. */
function offer(id: string) {
  const pad = navigator.getGamepads().find((p) => p?.id === id);
  if (!pad || recognized(pad)) return;
  try {
    const asked = JSON.parse(localStorage.getItem(ASKED) ?? "[]") as string[];
    if (asked.includes(id)) return;
    localStorage.setItem(ASKED, JSON.stringify([...asked, id]));
  } catch {
    return;
  }
  toast("Controle não reconhecido", { id: "controle", duration: 20_000, action: { label: "Configurar botões", onClick: openPadSetup } });
}

export function PadSetup({ pad }: { pad: Pad }) {
  const id = usePadId();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Setup>({});
  const [at, setAt] = useState(0);
  const [repeated, setRepeated] = useState(false);
  /** Vale um controle só, o do primeiro botão: o mesmo aparelho às vezes aparece duas vezes. */
  const using = useRef<{ id: string; index: number }>(null);

  useEffect(() => {
    const start = () => {
      using.current = null;
      setPicked({});
      setAt(0);
      setRepeated(false);
      setOpen(true);
    };
    addEventListener(OPEN_EVENT, start);
    return () => removeEventListener(OPEN_EVENT, start);
  }, []);
  useEffect(() => {
    if (id !== null) offer(id);
  }, [id]);

  const advance = (next: Setup) => {
    setRepeated(false);
    setPicked(next);
    if (at + 1 < SETUP.length) return setAt(at + 1);
    setOpen(false);
    const pad = using.current;
    if (!pad || !Object.keys(next).length) return;
    teach(pad.id, next);
    toast.success("Botões configurados.");
  };
  const press = useRef<(from: Gamepad, button: number) => void>(() => {});
  useEffect(() => {
    press.current = (from, button) => {
      using.current ??= { id: from.id, index: from.index };
      if (using.current.id !== from.id || using.current.index !== from.index) return;
      if (Object.values(picked).includes(button)) return setRepeated(true);
      advance({ ...picked, [SETUP[at]]: button });
    };
  });
  useEffect(() => (open ? onLearning((from, button) => press.current(from, button)) : undefined), [open]);

  const step = SETUP[at];
  const [xbox, sony, place] = NAMES[step];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogTitle className="display text-xl">Configurar botões</DialogTitle>
        {id === null ? (
          <DialogDescription className="mt-6 text-ink-2">Conecte o controle e pressione um botão.</DialogDescription>
        ) : (
          <>
            <DialogDescription className="nums mt-1 text-sm text-ink-2">
              Botão {at + 1} de {SETUP.length}
            </DialogDescription>
            <div className="grid h-40 place-items-center">
              {isFace(step) ? (
                <FaceDiamond pad={pad} lit={step} />
              ) : (
                <span className="scale-[2.25]">
                  <PadButton pad={pad} button={step} />
                </span>
              )}
            </div>
            <p className="text-center" aria-live="polite">
              <span className="block text-lg font-medium">Pressione {pad.startsWith("xbox") ? xbox : sony}</span>
              <span className="block text-sm text-ink-2">{repeated ? "Este botão já foi utilizado" : place}</span>
            </p>
            <div className="mt-6 flex justify-end">
              <Button onClick={() => advance(picked)}>Pular</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
