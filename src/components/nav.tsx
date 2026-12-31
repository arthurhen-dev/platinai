"use client";

import { ChartNoAxesColumn, CircleUserRound, Compass, House, LibraryBig, ListChecks, type LucideIcon, Settings, Trophy } from "lucide-react";
import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";

/** Nomes curtos, de uma palavra: é o que cabe em uma aba e se lê de relance. */
export const ITEMS: { href: string; label: string; icon: LucideIcon; also?: string; beta?: boolean }[] = [
  { href: "/painel", label: "Início", icon: House },
  { href: "/biblioteca", label: "Biblioteca", icon: LibraryBig, also: "/jogo/" },
  { href: "/jornada", label: "Lista", icon: ListChecks },
  { href: "/explorar", label: "Explorar", icon: Compass },
  { href: "/concluidos", label: "Platinas", icon: Trophy },
  { href: "/perfil", label: "Perfil", icon: CircleUserRound, beta: true },
  { href: "/estatisticas", label: "Estatísticas", icon: ChartNoAxesColumn },
  { href: "/configuracoes", label: "Ajustes", icon: Settings },
];
/** As que ficam no menu, iguais em todos os temas. Perfil, Estatísticas e Ajustes abrem pela foto. */
export const TABS = ITEMS.slice(0, 5);

export interface Me {
  /** No programa de PC não há conta para sair. */
  local?: boolean;
  name: string;
  avatarUrl: string | null;
  detail: string;
}

export async function leave() {
  await fetch("/api/auth/logout", { method: "POST" });
  // Carregamento completo de propósito: descarta tudo que estava em memória.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/");
}

/** Para onde a pessoa está indo. A barra acende a aba nova na hora, antes de a tela dela chegar. */
export const Heading = createContext<string | null>(null);
export const useActive = () => {
  const here = usePathname();
  const path = useContext(Heading) ?? here;
  return (item: (typeof ITEMS)[number]) => path.startsWith(item.href) || Boolean(item.also && path.startsWith(item.also));
};
