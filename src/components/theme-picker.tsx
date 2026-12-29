"use client";

import { Blend, Clapperboard, Joystick, LayoutGrid, LibraryBig, Monitor, Moon, PanelLeft, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MOTION_COOKIE, skinOf, THEME_BG, THEME_COOKIE, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Switch } from "./ui/switch";

const OPTIONS = [
  { id: "dark", label: "Escuro", help: "Padrão", icon: Moon },
  { id: "light", label: "Claro", help: "Lilás", icon: Sun },
  { id: "branco", label: "Branco", help: "Gradiente roxo", icon: Blend },
  { id: "system", label: "Automático", help: "Do sistema", icon: Monitor },
  { id: "locadora", label: "Locadora", help: "Prateleira", icon: LibraryBig },
  { id: "fliperama", label: "Fliperama", help: "Estilo arcade", icon: Joystick },
  { id: "esmeralda", label: "XCaixa", help: "Grade verde", icon: LayoutGrid },
  { id: "estacao", label: "Estação", help: "Cinematográfico", icon: Clapperboard },
  { id: "vapor", label: "Vapor", help: "Menu lateral", icon: PanelLeft },
] as const;

export function remember(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
}

function apply(theme: Theme) {
  remember(THEME_COOKIE, theme);
  document.documentElement.dataset.theme = theme;
  const light = theme === "light" || (theme === "system" && matchMedia("(prefers-color-scheme: light)").matches);
  const color = light ? THEME_BG.light : theme === "system" ? THEME_BG.dark : THEME_BG[theme];
  // A barra de status do celular acompanha a cor do topo.
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute("content", color);
}

export function ThemePicker({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial);
  const router = useRouter();
  return (
    <fieldset className="grid grid-cols-2 gap-2 @[34rem]:grid-cols-3">
      <legend className="sr-only">Tema</legend>
      {OPTIONS.map((o) => (
        <label
          key={o.id}
          className={cn(
            "flex cursor-pointer gap-3 rounded-md border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-ink",
            theme === o.id ? "border-cta bg-cta text-on-cta" : "border-edge hover:bg-raise",
          )}
        >
          <input
            type="radio"
            name="tema"
            className="sr-only"
            checked={theme === o.id}
            onChange={() => {
              const layout = skinOf(theme) !== skinOf(o.id);
              setTheme(o.id);
              apply(o.id);
              if (layout) router.refresh();
            }}
          />
          <o.icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block font-medium">{o.label}</span>
            <span className={cn("block text-sm", theme === o.id ? "" : "text-ink-2")}>{o.help}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function MotionToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  return (
    <div className="group-box mt-6 flex items-center justify-between gap-6 px-5 py-4 sm:px-6">
      <label htmlFor="animacoes" className="min-w-0">
        Animações
        <span className="mt-1 block text-sm text-ink-2">Desative para melhor desempenho</span>
      </label>
      <Switch
        id="animacoes"
        checked={on}
        onCheckedChange={(v) => {
          setOn(v);
          remember(MOTION_COOKIE, v ? "sim" : "nao");
          document.documentElement.dataset.motion = v ? "on" : "off";
        }}
      />
    </div>
  );
}
