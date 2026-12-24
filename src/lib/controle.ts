export const PADS = [
  { id: "xbox360", label: "Xbox 360" },
  { id: "xboxone", label: "Xbox One" },
  { id: "xboxseries", label: "Xbox Series" },
  { id: "ps3", label: "PS3" },
  { id: "ps4", label: "PS4" },
  { id: "ps5", label: "PS5" },
] as const;
export type Pad = (typeof PADS)[number]["id"];
export const PAD_COOKIE = "platin_controle";
/** Vazio é "automático": vale o controle que o PC reconhecer. */
export const parsePad = (value: string | undefined): Pad | null => PADS.find((p) => p.id === value)?.id ?? null;

/** Códigos que os controles informam pelo USB ou Bluetooth. */
const PRODUCTS: Record<string, Pad> = {
  "054c:0268": "ps3",
  "054c:05c4": "ps4",
  "054c:09cc": "ps4",
  "054c:0ba0": "ps4",
  "054c:0ce6": "ps5",
  "054c:0df2": "ps5",
  "045e:028e": "xbox360",
  "045e:028f": "xbox360",
  "045e:0291": "xbox360",
  "045e:02a1": "xbox360",
  "045e:0719": "xbox360",
  "045e:0b12": "xboxseries",
  "045e:0b13": "xboxseries",
};

const codes = (id: string) => {
  const m = /vendor:\s*([0-9a-f]{4})\s+product:\s*([0-9a-f]{4})/i.exec(id);
  return m ? { vendor: m[1].toLowerCase(), product: m[2].toLowerCase() } : null;
};

/**
 * De qual controle é este nome. O Windows entrega quase todo controle de Xbox como "Xbox 360 Controller (XInput)",
 * mesmo os novos: aí vale o do Xbox One, com os botões do meio de hoje, e a pessoa pode trocar em Ajustes.
 */
export function padOf(id: string): Pad {
  const code = codes(id);
  const known = code && PRODUCTS[`${code.vendor}:${code.product}`];
  if (known) return known;
  if (/dualsense|\bps5\b|playstation ?5/i.test(id)) return "ps5";
  if (/dualshock ?3|sixaxis|\bps3\b|playstation ?(\(r\))? ?3/i.test(id)) return "ps3";
  if (/dualshock|\bps4\b|playstation/i.test(id) || code?.vendor === "054c") return "ps4";
  if (/xbox series/i.test(id)) return "xboxseries";
  return "xboxone";
}

export type Direction = "up" | "down" | "left" | "right";
export type PadAction = "confirm" | "back" | "list" | "search" | "previous" | "next" | "pageUp" | "pageDown" | "home" | "settings" | "menu" | Direction;

/** Posições do padrão da web: 0 é sempre o botão de baixo, 3 o de cima, em qualquer marca. */
const BUTTONS: Record<number, PadAction> = {
  0: "confirm",
  1: "back",
  2: "list",
  3: "search",
  4: "previous",
  5: "next",
  6: "pageUp",
  7: "pageDown",
  8: "settings",
  9: "menu",
  12: "up",
  13: "down",
  14: "left",
  15: "right",
  // O botão do meio, com a marca, e o de tocar dos controles de PlayStation.
  16: "home",
  17: "home",
};
/** Controle da Sony que o PC não converteu: quadrado, xis, bola e triângulo vêm nesta ordem. */
const SONY_RAW: Record<number, number> = { 0: 2, 1: 0, 2: 1, 3: 3, 12: 16, 13: 17 };
const HAT: Direction[][] = [["up"], ["up", "right"], ["right"], ["right", "down"], ["down"], ["down", "left"], ["left"], ["left", "up"]];

type Raw = Pick<Gamepad, "id" | "mapping"> & { buttons: readonly { pressed: boolean; value?: number }[]; axes: readonly number[] };

/** O que está apertado agora. `scroll` vem da alavanca direita. */
export function readPad(pad: Raw): { down: Set<PadAction>; scroll: number } {
  const raw = pad.mapping !== "standard";
  const sony = raw && codes(pad.id)?.vendor === "054c";
  const down = new Set<PadAction>();
  pad.buttons.forEach((b, i) => {
    const at = sony ? (SONY_RAW[i] ?? i) : i;
    // Sem conversão, só os doze primeiros têm posição conhecida: as setas vêm em um eixo à parte.
    const action = raw && at > 11 && !(sony && at > 15) ? undefined : BUTTONS[at];
    // Os gatilhos são analógicos: um toque leve de quem só apoia o dedo não conta.
    if (action && (at === 6 || at === 7 ? b.pressed && (b.value ?? 1) > 0.4 : b.pressed)) down.add(action);
  });
  if (raw && pad.axes.length > 9 && Math.abs(pad.axes[9]) <= 1.01) for (const d of HAT[Math.round(((pad.axes[9] + 1) * 7) / 2)] ?? []) down.add(d);
  const [x = 0, y = 0] = pad.axes;
  if (Math.abs(x) > 0.6 || Math.abs(y) > 0.6) down.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up");
  const right = (raw ? pad.axes[5] : pad.axes[3]) ?? 0;
  return { down, scroll: Math.abs(right) > 0.2 && Math.abs(right) <= 1 ? right : 0 };
}
