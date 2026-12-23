"use client";

import { Joystick, LayoutGrid, LibraryBig, Monitor, Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MOTION_COOKIE, skinOf, THEME_BG, THEME_COOKIE, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Switch } from "./ui/switch";

const OPTIONS = [
  { id: "dark", label: "Escuro", help: "O principal", icon: Moon },
  { id: "light", label: "Claro", help: "Branco e azul", icon: Sun },
  { id: "system", label: "Automático", help: "Segue o aparelho", icon: Monitor },
  { id: "locadora", label: "Locadora", help: "Jogos na prateleira", icon: LibraryBig },
  { id: "fliperama", label: "Fliperama", help: "Lista de máquina", icon: Joystick },
  { id: "esmeralda", label: "Esmeralda", help: "Grade com luz verde", icon: LayoutGrid },
] as const;

function remember(name: string, value: string) {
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
    <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
    <div className="group-box mt-4 flex items-center justify-between gap-6 px-4 py-3">
      <label htmlFor="animacoes" className="min-w-0">
        Animações
        <span className="block text-sm text-ink-2">Desligue se o PC estiver lento.</span>
      </label>
      <Switch
        id="animacoes"
        checked={on}
        onCheckedChange={(v) => {
          setOn(v);
          remember(MOTION_COOKIE, v ? "sim" : "nao");
          if (v) delete document.documentElement.dataset.motion;
          else document.documentElement.dataset.motion = "off";
        }}
      />
    </div>
  );
}
