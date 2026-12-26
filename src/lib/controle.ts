import { buttonsOf } from "./controles";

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

/** Os que a pessoa ensina ao app, na ordem em que ele pergunta. As setas vêm sozinhas. */
export const SETUP = ["confirm", "back", "list", "search", "previous", "next", "pageUp", "pageDown", "settings", "menu"] as const;
/** Número de cada botão no controle da pessoa. */
export type Setup = Partial<Record<(typeof SETUP)[number], number>>;

export interface Layout {
  buttons: Record<number, PadAction>;
  /** Eixo da alavanca direita, para cima e para baixo */
  stick: number;
}

/** Posições do padrão da web: 0 é sempre o botão de baixo, 3 o de cima, em qualquer marca. */
const COMMON: Record<number, PadAction> = { 0: "confirm", 1: "back", 2: "list", 3: "search", 4: "previous", 5: "next", 6: "pageUp", 7: "pageDown", 8: "settings", 9: "menu" };
const STANDARD: Layout = {
  // 16 e 17: o botão do meio, com a marca, e o de tocar dos controles de PlayStation.
  buttons: { ...COMMON, 12: "up", 13: "down", 14: "left", 15: "right", 16: "home", 17: "home" },
  stick: 3,
};
/** Controle da Sony que o PC não converteu: quadrado, xis, bola e triângulo vêm nesta ordem. */
const SONY: Layout = { buttons: { ...COMMON, 0: "list", 1: "confirm", 2: "back", 12: "home", 13: "home" }, stick: 5 };
/** Fora do catálogo, a ordem mais comum. A pessoa corrige em Ajustes. */
const UNKNOWN: Layout = { buttons: COMMON, stick: 5 };
const HAT: Direction[][] = [["up"], ["up", "right"], ["right"], ["right", "down"], ["down"], ["down", "left"], ["left"], ["left", "up"]];

type Raw = Pick<Gamepad, "id" | "mapping"> & { buttons: readonly { pressed: boolean; value?: number }[]; axes: readonly number[] };

/** Ordem das letras de cada linha do catálogo. */
const LISTED: PadAction[] = [...SETUP, "home", "up", "down", "left", "right"];
function listed(id: string): Layout | undefined {
  const code = codes(id);
  const line = code && buttonsOf(code.vendor, code.product);
  if (!line) return;
  const buttons: Layout["buttons"] = {};
  LISTED.forEach((action, i) => line[i] !== "-" && (buttons[parseInt(line[i], 36)] = action));
  const stick = line[LISTED.length];
  return { buttons, stick: stick === "-" ? UNKNOWN.stick : Number(stick) };
}

/**
 * O que cada botão deste controle faz. O navegador só põe na ordem padrão os controles de Xbox, de PlayStation e poucos
 * outros. Nos demais, cada fabricante numera do seu jeito: vale o que a pessoa ensinou e, depois, o catálogo.
 */
export function layoutOf(pad: Pick<Gamepad, "id" | "mapping">, setup?: Setup | null): Layout {
  const base = pad.mapping === "standard" ? STANDARD : codes(pad.id)?.vendor === "054c" ? SONY : (listed(pad.id) ?? UNKNOWN);
  if (!setup) return base;
  const taught = Object.entries(setup) as [PadAction, number][];
  const buttons = Object.fromEntries(Object.entries(base.buttons).filter(([, action]) => !(action in setup))) as Layout["buttons"];
  for (const [action, at] of taught) buttons[at] = action;
  return { ...base, buttons };
}
/** O app sabe a ordem dos botões deste controle. */
export const recognized = (pad: Pick<Gamepad, "id" | "mapping">) => layoutOf(pad) !== UNKNOWN;

/** Nome para mostrar em Ajustes. Com o código do modelo quando não é de Xbox nem de PlayStation. */
export function nameOf(id: string): string {
  const code = codes(id);
  if (/standard gamepad/i.test(id) || !code || code.vendor === "054c") return PADS.find((p) => p.id === padOf(id))!.label;
  return `${id.replace(/\s*\(.*$/, "").trim() || "Controle"} (${code.vendor}:${code.product})`;
}

/** O que está apertado agora. `scroll` vem da alavanca direita. */
export function readPad(pad: Raw, { buttons, stick } = layoutOf(pad)): { down: Set<PadAction>; scroll: number } {
  const down = new Set<PadAction>();
  pad.buttons.forEach((b, i) => {
    const action = buttons[i];
    // Os gatilhos são analógicos: um toque leve de quem só apoia o dedo não conta.
    if (action && b.pressed && (!(action === "pageUp" || action === "pageDown") || (b.value ?? 1) > 0.4)) down.add(action);
  });
  // Sem conversão, as setas costumam vir em um eixo à parte.
  if (pad.mapping !== "standard" && pad.axes.length > 9 && Math.abs(pad.axes[9]) <= 1.01) for (const d of HAT[Math.round(((pad.axes[9] + 1) * 7) / 2)] ?? []) down.add(d);
  const [x = 0, y = 0] = pad.axes;
  if (Math.abs(x) > 0.6 || Math.abs(y) > 0.6) down.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up");
  const right = pad.axes[stick] ?? 0;
  return { down, scroll: Math.abs(right) > 0.2 && Math.abs(right) <= 1 ? right : 0 };
}
