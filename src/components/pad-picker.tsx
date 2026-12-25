"use client";

import { Gamepad2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PAD_COOKIE, type Pad, PADS, padOf } from "@/lib/controle";
import { cn } from "@/lib/utils";
import { FaceButtons, PadButton } from "./console/buttons";
import { usePadId } from "./console/controls";
import { remember } from "./theme-picker";

const USES = [
  [["confirm"], "Abrir ou confirmar"],
  [["back"], "Voltar"],
  [["list"], "Quero platinar"],
  [["search"], "Buscar jogo"],
  [["previous", "next"], "Trocar de aba"],
  [["pageUp", "pageDown"], "Alternar Roteiro e Conquistas ou rolar a página"],
  [["home"], "Ir para o Início"],
  [["settings"], "Abrir Ajustes"],
  [["menu"], "Abrir menu do perfil"],
] as const;

/** Escolhe o desenho dos botões. O que cada um faz é igual em todos. */
export function PadPicker({ initial }: { initial: Pad | null }) {
  const [chosen, setChosen] = useState(initial);
  const router = useRouter();
  const id = usePadId();
  const found = id === null ? null : padOf(id);
  const pad = chosen ?? found ?? "xboxone";
  const pick = (value: Pad | null) => {
    setChosen(value);
    remember(PAD_COOKIE, value ?? "auto");
    router.refresh();
  };
  return (
    <>
      <fieldset className="grid grid-cols-2 gap-2 @[30rem]:grid-cols-4">
        <legend className="sr-only">Botões do controle</legend>
        {[null, ...PADS.map((p) => p.id)].map((value) => {
          const on = chosen === value;
          const label = value === null ? "Automático" : PADS.find((p) => p.id === value)!.label;
          return (
            <label
              key={label}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-3 rounded-md border px-3 pb-3 pt-4 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-ink",
                value === null && "max-sm:col-span-2",
                on ? "border-cta bg-cta text-on-cta" : "border-edge hover:bg-raise",
              )}
            >
              <input type="radio" name="controle" className="sr-only" checked={on} onChange={() => pick(value)} />
              <span className="grid h-[3.375rem] place-items-center">{value === null ? <Gamepad2 className="size-9" strokeWidth={1.5} aria-hidden="true" /> : <FaceButtons pad={value} />}</span>
              <span className="text-sm font-medium">{label}</span>
            </label>
          );
        })}
      </fieldset>
      <p className="mt-4 text-sm text-ink-2">
        {chosen !== null
          ? "Aplicado a qualquer controle conectado."
          : found
            ? `Controle detectado: ${PADS.find((p) => p.id === found)!.label}.`
            : "Conecte o controle e pressione um botão para detectá-lo."}
      </p>
      <ul className="mt-6 grid gap-x-10 gap-y-3 @[30rem]:grid-cols-2">
        {USES.map(([buttons, label]) => (
          <li key={label} className="flex items-start gap-3 text-sm leading-[1.375rem]">
            <span className="flex w-[4.5rem] shrink-0 justify-end gap-1">
              {buttons.map((b) => (
                <PadButton key={b} pad={pad} button={b} />
              ))}
            </span>
            {label}
          </li>
        ))}
      </ul>
    </>
  );
}
