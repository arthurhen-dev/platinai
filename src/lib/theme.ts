export const THEMES = ["dark", "light", "branco", "system", "locadora", "fliperama", "esmeralda", "estacao", "vapor"] as const;
export type Theme = (typeof THEMES)[number];
/** Cada tema tem um layout. Escuro, claro, branco e automático dividem o principal, de vidro. */
const SKINS = ["locadora", "fliperama", "esmeralda", "estacao", "vapor"] as const;
export type Skin = "vidro" | (typeof SKINS)[number];
export const THEME_COOKIE = "platify_tema";
export const MOTION_COOKIE = "platify_animacoes";
/** Menu lateral do Vapor recolhido na tela grande. */
export const SIDE_COOKIE = "platin_lateral";
export const THEME_BG = { dark: "#150f24", light: "#e4dcf2", branco: "#ffffff", locadora: "#210e14", fliperama: "#160c04", esmeralda: "#33373b", estacao: "#0a1540", vapor: "#1b2838" };
// "palco" foi um tema até a 0.7: o layout dele virou o principal.
export const parseTheme = (value: string | undefined): Theme => THEMES.find((t) => t === value) ?? "dark";
export const skinOf = (theme: Theme): Skin => SKINS.find((s) => s === theme) ?? "vidro";
