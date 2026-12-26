"use client";

import { Joystick, LayoutGrid, LibraryBig, Monitor, Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MOTION_COOKIE, skinOf, THEME_BG, THEME_COOKIE, type Theme } from "@/lib/theme";
import { OptionList } from "./option-list";
import { Switch } from "./ui/switch";

const OPTIONS = [
  { id: "dark", label: "Escuro", help: "Padrão", icon: Moon },
  { id: "light", label: "Claro", help: "Lilás", icon: Sun },
  { id: "system", label: "Automático", help: "Do sistema", icon: Monitor },
  { id: "locadora", label: "Locadora", help: "Prateleira", icon: LibraryBig },
  { id: "fliperama", label: "Fliperama", help: "Estilo arcade", icon: Joystick },
  { id: "esmeralda", label: "XCaixa", help: "Grade verde", icon: LayoutGrid },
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
    <OptionList
      legend="Tema"
      name="tema"
      value={theme}
      options={OPTIONS.map((o) => ({ id: o.id, label: o.label, detail: o.help, icon: <o.icon className="size-5 shrink-0" aria-hidden="true" /> }))}
      onPick={(id) => {
        const layout = skinOf(theme) !== skinOf(id);
        setTheme(id);
        apply(id);
        if (layout) router.refresh();
      }}
    />
  );
}

export function MotionToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  return (
    <div className="group-box mt-4 flex items-center justify-between gap-6 px-4 py-4">
      <label htmlFor="animacoes" className="min-w-0">
        Animações
        <span className="block text-sm text-ink-2">Desative para melhor desempenho</span>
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
