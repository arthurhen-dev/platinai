"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PAD_COOKIE, type Pad, PADS, padOf } from "@/lib/controle";
import { FaceButtons, PadButton } from "./console/buttons";
import { usePadId } from "./console/controls";
import { OptionList } from "./option-list";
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
      <OptionList
        legend="Botões do controle"
        name="controle"
        value={chosen ?? "auto"}
        options={[{ id: "auto" as const, label: "Automático" }, ...PADS.map((p) => ({ id: p.id, label: p.label, detail: <FaceButtons pad={p.id} /> }))]}
        onPick={(id) => pick(id === "auto" ? null : id)}
      />
      <p className="mt-4 text-sm text-ink-2">
        {chosen !== null
          ? "Aplicado a qualquer controle conectado"
          : found
            ? `Controle detectado: ${PADS.find((p) => p.id === found)!.label}`
            : "Conecte o controle e pressione um botão"}
      </p>
      <ul className="mt-6 grid gap-y-3">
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
