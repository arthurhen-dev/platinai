import type { Metadata } from "next";

export const metadata: Metadata = { title: "Overlay" };

/** Sem fundo próprio: no programa de PC, o jogo aparece por trás. */
export default function OverlayLayout({ children }: { children: React.ReactNode }) {
  return <div data-overlay>{children}</div>;
}
