import { buttonsOf } from "./controles";

export const PADS = [
  { id: "xbox360", label: "Xbox 360" },
  { id: "xboxone", label: "Xbox One" },
  { id: "xboxseries", label: "Xbox Series" },
  { id: "ps3", label: "PS3" },
  { id: "ps4", label: "PS4" },
  { id: "ps5", label: "PS5" },
  { id: "pc", label: "Controle de PC" },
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
 * Os de outras marcas são "Controle de PC".
 */
export function padOf(id: string): Pad {
  const code = codes(id);
  const known = code && PRODUCTS[`${code.vendor}:${code.product}`];
  if (known) return known;
  if (/dualsense|\bps5\b|playstation ?5/i.test(id)) return "ps5";
  if (/dualshock ?3|sixaxis|\bps3\b|playstation ?(\(r\))? ?3/i.test(id)) return "ps3";
  if (/dualshock|\bps4\b|playstation/i.test(id) || code?.vendor === "054c") return "ps4";
  if (/xbox series/i.test(id)) return "xboxseries";
  if (/xbox|xinput/i.test(id) || code?.vendor === "045e") return "xboxone";
  return "pc";
}

export type Direction = "up" | "down" | "left" | "right";
export type PadAction = "confirm" | "back" | "list" | "search" | "previous" | "next" | "pageUp" | "pageDown" | "home" | "settings" | "menu" | Direction;

/** O que a pessoa ensina ao app, na ordem em que ele pergunta. */
export const SETUP = ["confirm", "back", "up", "previous", "next", "list", "search", "pageUp", "pageDown", "settings", "menu", "down", "left", "right"] as const;
/** Se estes cinco já fazem o que deviam, a ordem dos botões está certa e o resto não precisa ser perguntado. */
export const QUICK = 5;
/** Um botão, pelo número, ou um eixo que passa deste valor. Setas e gatilhos vêm em eixos em muitos controles. */
export type Input = number | { axis: number; value: number };
export type Setup = Partial<Record<(typeof SETUP)[number], Input>>;

export interface Layout {
  buttons: Record<number, PadAction>;
  axes?: { axis: number; value: number; action: PadAction }[];
  /** As setas vêm no eixo 9, com um valor para cada direção */
  hat?: boolean;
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
const SONY: Layout = { buttons: { ...COMMON, 0: "list", 1: "confirm", 2: "back", 12: "home", 13: "home" }, hat: true, stick: 5 };
/** Fora do catálogo, a ordem mais comum. */
const UNKNOWN: Layout = { buttons: COMMON, hat: true, stick: 5 };
const HAT_AXIS = 9;
const HAT: Direction[][] = [["up"], ["up", "right"], ["right"], ["right", "down"], ["down"], ["down", "left"], ["left"], ["left", "up"]];

type Raw = Pick<Gamepad, "id" | "mapping"> & { buttons: readonly { pressed: boolean; value?: number }[]; axes: readonly number[] };

/** Ordem das letras de cada linha do catálogo. */
const LISTED: PadAction[] = ["confirm", "back", "list", "search", "previous", "next", "pageUp", "pageDown", "settings", "menu", "home", "up", "down", "left", "right"];
function listed(id: string): Layout | undefined {
  const code = codes(id);
  const line = code && buttonsOf(code.vendor, code.product);
  if (!line) return;
  const buttons: Layout["buttons"] = {};
  LISTED.forEach((action, i) => line[i] !== "-" && (buttons[parseInt(line[i], 36)] = action));
  const stick = line[LISTED.length];
  return { buttons, hat: true, stick: stick === "-" ? UNKNOWN.stick : Number(stick) };
}

/**
 * O que cada botão deste controle faz. O navegador só põe na ordem padrão os controles de Xbox, de PlayStation e poucos
 * outros. Nos demais, cada fabricante numera do seu jeito, e controles diferentes usam o mesmo código: o catálogo é só o
 * palpite inicial. Vale sempre o que a pessoa ensinou.
 */
export function layoutOf(pad: Pick<Gamepad, "id" | "mapping">, setup?: Setup | null): Layout {
  const base = pad.mapping === "standard" ? STANDARD : codes(pad.id)?.vendor === "054c" ? SONY : (listed(pad.id) ?? UNKNOWN);
  if (!setup) return base;
  const buttons = Object.fromEntries(Object.entries(base.buttons).filter(([, action]) => !(action in setup))) as Layout["buttons"];
  const axes: NonNullable<Layout["axes"]> = [];
  for (const [action, input] of Object.entries(setup) as [PadAction, Input][]) {
    if (typeof input === "number") buttons[input] = action;
    else axes.push({ ...input, action });
  }
  return { ...base, buttons, axes, hat: base.hat && !("up" in setup) };
}
/** O que a pessoa apertou já faz isto, sem ensinar nada. */
export function already({ buttons, hat }: Layout, input: Input, action: PadAction): boolean {
  if (typeof input === "number") return buttons[input] === action;
  const { axis, value } = input;
  if (axis === HAT_AXIS) return Boolean(hat) && HAT[Math.round(((value + 1) * 7) / 2)]?.join() === action;
  // A alavanca esquerda sempre anda. Em alguns controles as setas são ela.
  return (axis === 0 && action === (value < 0 ? "left" : "right")) || (axis === 1 && action === (value < 0 ? "up" : "down"));
}
/** Marca sem ordem conhecida: na primeira vez, o app confere os botões com a pessoa. */
export const needsCheck = (id: string) => padOf(id) === "pc";

/** Nome para mostrar em Ajustes. Com o código do modelo quando não é de Xbox nem de PlayStation. */
export function nameOf(id: string): string {
  const pad = padOf(id);
  if (pad !== "pc") return PADS.find((p) => p.id === pad)!.label;
  const code = codes(id);
  const name = id.replace(/\s*\(.*$/, "").trim() || "Controle de PC";
  return code ? `${name} (${code.vendor}:${code.product})` : name;
}

/** No eixo das setas cada direção é um valor exato, e parado ele fica fora da faixa. Nos outros, basta passar da metade. */
const reached = (v: number, { axis, value }: { axis: number; value: number }) => (axis === HAT_AXIS ? Math.abs(v - value) < 0.08 : value > 0 ? v > 0.5 && v <= 1.01 : v < -0.5 && v >= -1.01);

/** O que está apertado agora. `scroll` vem da alavanca direita. */
export function readPad(pad: Raw, { buttons, axes, hat, stick } = layoutOf(pad)): { down: Set<PadAction>; scroll: number } {
  const down = new Set<PadAction>();
  pad.buttons.forEach((b, i) => {
    const action = buttons[i];
    // Os gatilhos são analógicos: um toque leve de quem só apoia o dedo não conta.
    if (action && b.pressed && (!(action === "pageUp" || action === "pageDown") || (b.value ?? 1) > 0.4)) down.add(action);
  });
  for (const way of axes ?? []) if (reached(pad.axes[way.axis] ?? 0, way)) down.add(way.action);
  // Sem conversão, as setas costumam vir em um eixo à parte.
  if (hat && pad.axes.length > HAT_AXIS && Math.abs(pad.axes[HAT_AXIS]) <= 1.01) for (const d of HAT[Math.round(((pad.axes[HAT_AXIS] + 1) * 7) / 2)] ?? []) down.add(d);
  const [x = 0, y = 0] = pad.axes;
  if (Math.abs(x) > 0.6 || Math.abs(y) > 0.6) down.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up");
  const right = pad.axes[stick] ?? 0;
  return { down, scroll: Math.abs(right) > 0.2 && Math.abs(right) <= 1 ? right : 0 };
}
