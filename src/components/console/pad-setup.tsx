"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { already, type Direction, type Input, layoutOf, needsCheck, type Pad, QUICK, SETUP, type Setup } from "@/lib/controle";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Cross, FaceDiamond, PadButton } from "./buttons";
import { configured, onLearning, teach, usePadId } from "./controls";

const OPEN_EVENT = "platin:botoes";
/** Abre a janela que ensina ao app os botões do controle ligado. */
export const openPadSetup = () => dispatchEvent(new CustomEvent(OPEN_EVENT));

type Step = (typeof SETUP)[number];
/** O nome em controles de Xbox, o nome nos de PlayStation e onde fica. Em controle de PC vale o lugar. */
const NAMES: Record<Step, [string, string, string]> = {
  confirm: ["A", "Xis", "o botão de baixo"],
  back: ["B", "Bola", "o botão da direita"],
  list: ["X", "Quadrado", "o botão da esquerda"],
  search: ["Y", "Triângulo", "o botão de cima"],
  previous: ["LB", "L1", "L1, superior esquerdo"],
  next: ["RB", "R1", "R1, superior direito"],
  pageUp: ["LT", "L2", "L2, gatilho esquerdo"],
  pageDown: ["RT", "R2", "R2, gatilho direito"],
  settings: ["Back", "Select", "Select"],
  menu: ["Start", "Start", "Start"],
  up: ["a seta para cima", "a seta para cima", "a seta para cima"],
  down: ["a seta para baixo", "a seta para baixo", "a seta para baixo"],
  left: ["a seta para a esquerda", "a seta para a esquerda", "a seta para a esquerda"],
  right: ["a seta para a direita", "a seta para a direita", "a seta para a direita"],
};
const FACES = ["confirm", "back", "list", "search"] as const;
const WAYS: readonly Step[] = ["up", "down", "left", "right"];
const isFace = (step: Step): step is (typeof FACES)[number] => (FACES as readonly Step[]).includes(step);
const isWay = (step: Step): step is Direction => WAYS.includes(step);
const same = (a: Input | undefined, b: Input) => JSON.stringify(a) === JSON.stringify(b);

const ASKED = "platin_controle_conferido";
/** Controle de PC ligado pela primeira vez: a conferência abre sozinha, uma vez por controle. */
function firstTime(id: string) {
  if (!needsCheck(id) || configured(id)) return false;
  try {
    const asked = JSON.parse(localStorage.getItem(ASKED) ?? "[]") as string[];
    if (asked.includes(id)) return false;
    localStorage.setItem(ASKED, JSON.stringify([...asked, id]));
    return true;
  } catch {
    return false;
  }
}

/** O que ainda falta perguntar, conforme o que já se sabe. */
function stepsFor(wrong: ReadonlySet<Step>): readonly Step[] {
  if (!wrong.size) return SETUP.slice(0, QUICK);
  // As quatro setas vêm do mesmo lugar: com a de cima certa, as outras também estão.
  return SETUP.filter((s) => !isWay(s) || s === "up" || wrong.has("up"));
}

/** Ensina os botões. Primeiro confere cinco: se todos já funcionam, termina ali. */
export function PadSetup({ pad }: { pad: Pad }) {
  const id = usePadId();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Setup>({});
  const [wrong, setWrong] = useState<ReadonlySet<Step>>(new Set());
  const [at, setAt] = useState(0);
  const [repeated, setRepeated] = useState(false);
  /** Vale um controle só, o do primeiro botão: o mesmo aparelho às vezes aparece duas vezes. */
  const using = useRef<Gamepad>(null);

  useEffect(() => {
    const start = () => {
      using.current = null;
      setPicked({});
      setWrong(new Set());
      setAt(0);
      setRepeated(false);
      setOpen(true);
    };
    addEventListener(OPEN_EVENT, start);
    return () => removeEventListener(OPEN_EVENT, start);
  }, []);
  useEffect(() => {
    if (id === null) return;
    // Espera a vez se houver outra janela aberta, como a de novidades.
    const timer = setInterval(() => {
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      clearInterval(timer);
      if (firstTime(id)) openPadSetup();
    }, 400);
    return () => clearInterval(timer);
  }, [id]);

  const steps = stepsFor(wrong);
  const advance = (next: Setup, bad: ReadonlySet<Step>) => {
    setRepeated(false);
    setPicked(next);
    setWrong(bad);
    if (at + 1 < stepsFor(bad).length) return setAt(at + 1);
    setOpen(false);
    const pad = using.current;
    if (!pad) return;
    // Guarda só o que muda. Vazio quer dizer conferido, e tudo certo.
    teach(pad.id, Object.fromEntries(Object.entries(next).filter(([step]) => bad.has(step as Step))));
    toast.success("Controle configurado.");
  };
  const press = useRef<(from: Gamepad, input: Input) => void>(() => {});
  useEffect(() => {
    press.current = (from, input) => {
      using.current ??= from;
      if (using.current.id !== from.id || using.current.index !== from.index) return;
      const step = steps[at];
      // Mexer na alavanca sem querer não responde por um botão.
      if (typeof input !== "number" && !isWay(step) && step !== "pageUp" && step !== "pageDown") return;
      if (Object.values(picked).some((other) => same(other, input))) return setRepeated(true);
      advance({ ...picked, [step]: input }, already(layoutOf(from), input, step) ? wrong : new Set([...wrong, step]));
    };
  });
  useEffect(() => (open ? onLearning((from, input) => press.current(from, input)) : undefined), [open]);

  const step = steps[at];
  const [xbox, sony, place] = NAMES[step];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogTitle className="display text-xl">{pad === "pc" ? "Controle de PC" : "Configurar botões"}</DialogTitle>
        {id === null ? (
          <DialogDescription className="mt-6 text-ink-2">Conecte o controle e pressione um botão.</DialogDescription>
        ) : (
          <>
            <DialogDescription className="nums mt-2 text-sm text-ink-2">
              Botão {at + 1} de {steps.length}
            </DialogDescription>
            <div className="grid h-40 place-items-center">
              {isFace(step) ? (
                <FaceDiamond pad={pad} lit={step} />
              ) : isWay(step) ? (
                <Cross lit={step} />
              ) : (
                <span className="scale-[2.25]">
                  <PadButton pad={pad} button={step} />
                </span>
              )}
            </div>
            <p className="text-center" aria-live="polite">
              <span className="block text-lg font-medium">Pressione {pad === "pc" ? place : pad.startsWith("xbox") ? xbox : sony}</span>
              <span className="mt-1 block min-h-[1.4em] text-sm text-ink-2">{repeated && "Este botão já foi utilizado"}</span>
            </p>
            <div className="mt-6 flex justify-end">
              <Button onClick={() => advance(picked, wrong)}>Pular</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
