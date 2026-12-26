"use client";

import { Tooltip as T } from "radix-ui";
import { useState } from "react";

/** Nome de um botão que só tem ícone. `when`: decide na hora se precisa aparecer. */
export function Tip({ label, side = "bottom", when, children }: { label: string; side?: "bottom" | "right"; when?: () => boolean; children: React.ReactNode }) {
  return (
    <T.Provider delayDuration={250} skipDelayDuration={150}>
      <TipRoot label={label} side={side} when={when}>
        {children}
      </TipRoot>
    </T.Provider>
  );
}

function TipRoot({ label, side, when, children }: { label: string; side: "bottom" | "right"; when?: () => boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <T.Root open={open} onOpenChange={(next) => setOpen(next && (!when || when()))}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={8} collisionPadding={8} className="tip z-[60] rounded-sm border border-edge bg-pop px-2 py-1 text-xs text-ink shadow-[0_4px_12px_rgb(0_0_0/0.35)]">
          {label}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
