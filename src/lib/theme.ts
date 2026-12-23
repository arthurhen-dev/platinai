export const THEMES = ["dark", "light", "system", "locadora", "fliperama", "esmeralda"] as const;
export type Theme = (typeof THEMES)[number];
/** Cada tema tem um layout. Escuro, claro e automático dividem o principal, de vidro. */
export type Skin = "vidro" | "locadora" | "fliperama" | "esmeralda";
export const THEME_COOKIE = "platify_tema";
export const MOTION_COOKIE = "platify_animacoes";
export const THEME_BG = { dark: "#150f24", light: "#fafbff", locadora: "#210e14", fliperama: "#160c04", esmeralda: "#33373b" };
// "palco" foi um tema até a 0.7: o layout dele virou o principal.
export const parseTheme = (value: string | undefined): Theme => THEMES.find((t) => t === value) ?? "dark";
export const skinOf = (theme: Theme): Skin => (theme === "locadora" || theme === "fliperama" || theme === "esmeralda" ? theme : "vidro");
