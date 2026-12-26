import type { Pad, PadAction } from "@/lib/controle";
import { cn } from "@/lib/utils";

type Face = "confirm" | "back" | "list" | "search";
const LETTERS: Record<Face, string> = { confirm: "A", back: "B", list: "X", search: "Y" };
/** Verde, vermelho, azul e amarelo, como nas letras do controle. */
const LETTER_COLOR: Record<Face, string> = { confirm: "#83dc5f", back: "#ff7a70", list: "#69b3ff", search: "#ffd44f" };
const GLASS_COLOR: Record<Face, string> = { confirm: "#3b8a28", back: "#c03434", list: "#2c68c4", search: "#8a6300" };
const SHAPES: Record<Face, React.ReactNode> = {
  confirm: <path d="m8.2 8.2 7.6 7.6m0-7.6-7.6 7.6" />,
  back: <circle cx="12" cy="12" r="4.6" />,
  list: <rect x="7.8" y="7.8" width="8.4" height="8.4" rx="0.4" />,
  search: <path d="M12 6.9 16.8 15.4H7.2Z" />,
};
const SHAPE_COLOR: Record<Face, string> = { confirm: "#93b8ff", back: "#ff8388", list: "#f2a0d8", search: "#63dbb8" };

const isXbox = (pad: Pad) => pad.startsWith("xbox");

/** Um dos quatro botões da direita, com a letra ou a forma do controle da pessoa. */
function FaceButton({ pad, button }: { pad: Pad; button: Face }) {
  const body = pad === "xbox360" ? GLASS_COLOR[button] : pad === "ps5" ? "#f5f4f9" : pad === "xboxseries" ? "#0c0b10" : "#24212c";
  const ring = pad === "ps5" ? "#77748a" : pad === "xboxseries" ? "rgb(255 255 255 / 0.24)" : "rgb(255 255 255 / 0.3)";
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="11.25" fill={body} stroke={ring} strokeWidth="1" />
      {isXbox(pad) ? (
        <text x="12" y="12.4" textAnchor="middle" dominantBaseline="central" fontSize="13.5" fontWeight="700" fill={pad === "xbox360" ? "#fff" : LETTER_COLOR[button]}>
          {LETTERS[button]}
        </text>
      ) : (
        <g fill="none" stroke={pad === "ps5" ? "#4b4958" : SHAPE_COLOR[button]} strokeWidth={pad === "ps3" ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round">
          {SHAPES[button]}
        </g>
      )}
    </svg>
  );
}

const LABELS = {
  previous: ["LB", "L1"],
  next: ["RB", "R1"],
  pageUp: ["LT", "L2"],
  pageDown: ["RT", "R2"],
} as const;

function Shoulder({ pad, button }: { pad: Pad; button: keyof typeof LABELS }) {
  const trigger = button === "pageUp" || button === "pageDown";
  const left = button === "previous" || button === "pageUp";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid h-[1.375rem] min-w-8 shrink-0 place-items-center border border-edge bg-raise px-1.5 text-[0.6875rem] font-bold leading-none text-ink",
        trigger ? "rounded-t-[11px] rounded-b-[4px]" : left ? "rounded-[5px] rounded-tl-[11px]" : "rounded-[5px] rounded-tr-[11px]",
      )}
    >
      {LABELS[button][isXbox(pad) ? 0 : 1]}
    </span>
  );
}

const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const BARS = <path d="M4 5h8M4 8h8M4 11h8" />;
/** Os dois botões do meio mudaram de nome e de desenho a cada geração. */
const MIDDLE: Record<Pad, Record<"settings" | "menu", React.ReactNode>> = {
  xbox360: { settings: "Back", menu: "Start" },
  xboxone: { settings: <path d="M3.5 3.5h6v5h-6zM6.5 11v1.5h6v-5H11" />, menu: BARS },
  xboxseries: { settings: <path d="M3.5 3.5h6v5h-6zM6.5 11v1.5h6v-5H11" />, menu: BARS },
  ps3: { settings: "Select", menu: "Start" },
  ps4: { settings: "Share", menu: "Options" },
  ps5: { settings: <path d="M8 6.4V3M5.2 7.4 3 4.9M10.8 7.4 13 4.9M6 11.5h4" />, menu: BARS },
};

function Middle({ pad, button }: { pad: Pad; button: "home" | "settings" | "menu" }) {
  // O do meio leva a marca do controle: aqui, só o nome dela.
  const mark = button === "home" ? (isXbox(pad) ? "Xbox" : "PS") : MIDDLE[pad][button];
  return (
    <span aria-hidden="true" className={cn("inline-grid h-[1.375rem] shrink-0 place-items-center rounded-full border border-edge bg-raise text-ink", typeof mark === "string" ? "px-2 text-[0.6875rem] font-semibold leading-none" : pad === "ps5" ? "w-7" : "w-[1.375rem]")}>
      {typeof mark === "string" ? (
        mark
      ) : (
        <svg viewBox="0 0 16 16" className="size-3.5" {...line}>
          {mark}
        </svg>
      )}
    </span>
  );
}

/** O desenho de um botão no controle escolhido. O nome da ação vem sempre escrito ao lado. */
export function PadButton({ pad, button }: { pad: Pad; button: Exclude<PadAction, "up" | "down" | "left" | "right"> }) {
  if (button === "home" || button === "settings" || button === "menu") return <Middle pad={pad} button={button} />;
  if (button in LABELS) return <Shoulder pad={pad} button={button as keyof typeof LABELS} />;
  return <FaceButton pad={pad} button={button as Face} />;
}

/** Os quatro botões da direita, em fila, para reconhecer o controle na lista. */
export function FaceButtons({ pad }: { pad: Pad }) {
  return (
    <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
      {(["confirm", "back", "list", "search"] as const).map((b) => (
        <FaceButton key={b} pad={pad} button={b} />
      ))}
    </span>
  );
}

const PLACE: Record<Face, string> = { search: "col-start-2 row-start-1", list: "col-start-1 row-start-2", back: "col-start-3 row-start-2", confirm: "col-start-2 row-start-3" };
/** Os quatro botões como ficam no controle, com um aceso. */
export function FaceDiamond({ pad, lit }: { pad: Pad; lit: Face }) {
  return (
    <span className="grid grid-cols-3 gap-1 [&_svg]:size-10" aria-hidden="true">
      {(["search", "list", "back", "confirm"] as const).map((b) => (
        <span key={b} className={cn("grid rounded-full", PLACE[b], b === lit ? "outline-2 outline-offset-2 outline-blue-ink" : "opacity-30")}>
          <FaceButton pad={pad} button={b} />
        </span>
      ))}
    </span>
  );
}
