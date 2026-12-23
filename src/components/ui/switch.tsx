"use client";

import { Switch as S } from "radix-ui";

export function Switch(props: React.ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      className="relative after:absolute after:-inset-2.5 h-6 w-11 shrink-0 rounded-full border border-edge bg-raise transition-colors data-[state=checked]:border-cta data-[state=checked]:bg-cta disabled:opacity-50"
      {...props}
    >
      <S.Thumb className="block size-4 translate-x-1 rounded-full bg-ink-2 transition-transform data-[state=checked]:translate-x-[1.375rem] data-[state=checked]:bg-on-cta" />
    </S.Root>
  );
}
