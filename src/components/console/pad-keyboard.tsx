"use client";

import { Dialog as D } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import type { Pad } from "@/lib/controle";
import { cn } from "@/lib/utils";
import { PadButton } from "./buttons";
import { onTyping, TYPE_EVENT } from "./controls";

const ROWS = ["1234567890", "qwertyuiop", "asdfghjklç", "zxcvbnm:-."];

/** Escreve no campo como se fosse o teclado, para a busca da página reagir. */
function write(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const type = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(type.prototype, "value")!.set!.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Teclado na tela: com o controle, um campo de texto abre isto em vez de ficar sem saída. */
export function PadKeyboard({ pad }: { pad: Pad }) {
  const [field, setField] = useState<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [text, setText] = useState("");
  const first = useRef<HTMLButtonElement>(null);
  /** O foco volta para cá, mesmo depois de o teclado já ter fechado */
  const origin = useRef<HTMLElement>(null);

  useEffect(() => {
    const open = (e: Event) => {
      const target = (e as CustomEvent<HTMLInputElement>).detail;
      origin.current = target;
      setText(target.value);
      setField(target);
    };
    addEventListener(TYPE_EVENT, open);
    return () => removeEventListener(TYPE_EVENT, open);
  }, []);

  const change = (value: string) => {
    if (!field) return;
    const next = field.maxLength > 0 ? value.slice(0, field.maxLength) : value;
    setText(next);
    write(field, next);
  };
  const done = () => {
    const form = field?.form;
    setField(null);
    if (form && field?.type === "search") form.requestSubmit();
  };
  // Os botões do controle mudam de função enquanto se digita.
  const run = useRef<Record<string, () => void>>({});
  useEffect(() => {
    run.current = { list: () => change(text.slice(0, -1)), search: () => change(`${text} `), menu: done };
  });
  useEffect(() => {
    if (!field) return;
    return onTyping((action) => {
      run.current[action]?.();
      return action in run.current || action === "previous" || action === "next" || action === "home" || action === "settings" || action === "pageUp" || action === "pageDown";
    });
  }, [field]);

  const label = field?.labels?.[0]?.textContent?.trim() || field?.getAttribute("aria-label") || field?.placeholder || "Escrever";
  const key = "grid h-11 place-items-center rounded-md bg-raise text-lg transition-[scale,background-color] duration-100 hover:bg-ink/20 active:scale-95";
  return (
    <D.Root open={field !== null} onOpenChange={(open) => !open && setField(null)}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <D.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            first.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            origin.current?.focus({ preventScroll: true });
          }}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[46rem] rounded-t-lg border border-b-0 border-edge bg-pop p-5"
        >
          <D.Title className="text-sm text-ink-2">{label}</D.Title>
          <p className="mb-4 mt-1 min-h-9 truncate border-b-2 border-cta pb-1.5 text-xl font-medium" aria-live="polite">
            {text}
            <span className="ml-px inline-block h-5 w-0.5 translate-y-0.5 bg-blue-ink" aria-hidden="true" />
          </p>
          <div className="grid grid-cols-10 gap-1.5">
            {ROWS.flatMap((row) => [...row]).map((c) => (
              <button key={c} ref={c === "q" ? first : undefined} type="button" className={key} onClick={() => change(text + c)}>
                {c}
              </button>
            ))}
            <button type="button" className={cn(key, "col-span-3 flex items-center justify-center gap-2 text-base")} onClick={() => change(text.slice(0, -1))}>
              <PadButton pad={pad} button="list" /> Apagar
            </button>
            <button type="button" className={cn(key, "col-span-4 flex items-center justify-center gap-2 text-base")} onClick={() => change(`${text} `)}>
              <PadButton pad={pad} button="search" /> Espaço
            </button>
            <button type="button" className={cn(key, "col-span-3 flex items-center justify-center gap-2 bg-cta text-base font-semibold text-on-cta hover:bg-cta [&>span]:border-current [&>span]:bg-transparent [&>span]:text-current")} onClick={done}>
              <PadButton pad={pad} button="menu" /> Pronto
            </button>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
