"use client";

import { usePathname, useRouter } from "next/navigation";
import { useBack } from "../back-button";
import { useControls } from "./controls";

/** Controle nas páginas fora da moldura do app, como a de privacidade: sem isto, quem chegou por ele não consegue voltar. */
export function LooseControls() {
  const router = useRouter();
  const back = useBack();
  const go = (href: string) => () => router.push(href);
  useControls({ back, path: usePathname(), home: go("/painel"), settings: go("/configuracoes"), library: go("/biblioteca"), list: () => {}, section: () => {}, arrows: false });
  return null;
}
