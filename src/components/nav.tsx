"use client";

import { ChartNoAxesColumn, Compass, House, LibraryBig, ListChecks, Settings, Trophy } from "lucide-react";
import { usePathname } from "next/navigation";

/** Nomes curtos, de uma palavra: é o que cabe em uma aba e se lê de relance. */
export const ITEMS = [
  { href: "/painel", label: "Início", icon: House },
  { href: "/biblioteca", label: "Biblioteca", icon: LibraryBig, also: "/jogo/" },
  { href: "/jornada", label: "Lista", icon: ListChecks },
  { href: "/explorar", label: "Explorar", icon: Compass },
  { href: "/concluidos", label: "Platinas", icon: Trophy },
  { href: "/estatisticas", label: "Estatísticas", icon: ChartNoAxesColumn },
  { href: "/configuracoes", label: "Ajustes", icon: Settings },
];
/** As que ficam na barra. O resto abre pela foto do perfil. */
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

export const useActive = () => {
  const path = usePathname();
  return (item: (typeof ITEMS)[number]) => path.startsWith(item.href) || Boolean(item.also && path.startsWith(item.also));
};
