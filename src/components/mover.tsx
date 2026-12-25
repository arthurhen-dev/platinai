"use client";

import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, GripVertical } from "lucide-react";
import { DropdownMenu as M } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./ui/button";

/** Daqui para cima é arrastar; menos que isso é um clique com a mão tremendo. */
const SLACK = 6;
/** Faixa perto da borda da janela em que a página rola sozinha enquanto a pessoa arrasta. */
const EDGE = 110;

/** Ordem provisória enquanto alguém arrasta um cartão. A lista de verdade só muda ao soltar. */
export function useDragOrder(ids: number[], done: (ids: number[]) => void) {
  const [drag, setDrag] = useState<{ id: number; ids: number[] } | null>(null);
  const now = useRef({ ids, done });
  useEffect(() => {
    now.current = { ids, done };
  });
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  /** Devolve true quando houve arraste, para o clique não abrir o menu. */
  const grab = (id: number, e: React.PointerEvent<HTMLElement>, moved: () => void) => {
    if (e.button !== 0) return;
    const from = { x: e.clientX, y: e.clientY };
    let at = from;
    let order: number[] | null = null;
    let last: number | null = null;
    let frame = 0;
    const under = () => {
      const card = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>("[data-ordem]");
      return card ? Number(card.dataset.ordem) : null;
    };
    const place = () => {
      const over = under();
      if (over === last) return;
      last = over;
      if (!order || over === null || over === id) return;
      const next = order.filter((x) => x !== id);
      next.splice(order.indexOf(over), 0, id);
      order = next;
      setDrag({ id, ids: next });
      // Os cartões têm tamanhos diferentes: o que parar debaixo do cursor por causa da troca não conta como escolha.
      requestAnimationFrame(() => requestAnimationFrame(() => (last = under())));
    };
    const roll = () => {
      const speed = at.y < EDGE ? (at.y - EDGE) / 7 : at.y > innerHeight - EDGE ? (at.y - innerHeight + EDGE) / 7 : 0;
      if (speed) {
        scrollBy({ top: speed, behavior: "instant" });
        place();
      }
      frame = requestAnimationFrame(roll);
    };
    const move = (m: PointerEvent) => {
      at = { x: m.clientX, y: m.clientY };
      if (!order) {
        if (Math.hypot(at.x - from.x, at.y - from.y) < SLACK) return;
        order = now.current.ids;
        last = id;
        moved();
        setDrag({ id, ids: order });
        frame = requestAnimationFrame(roll);
      }
      place();
    };
    const end = (keep: boolean) => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", cancel);
      removeEventListener("keydown", key, true);
      stop.current = null;
      if (order && keep && order.some((x, i) => x !== now.current.ids[i])) now.current.done(order);
      setDrag(null);
    };
    const up = () => end(true);
    const cancel = () => end(false);
    const key = (k: KeyboardEvent) => {
      if (k.key !== "Escape") return;
      k.stopPropagation();
      end(false);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", cancel);
    addEventListener("keydown", key, true);
    stop.current = () => end(false);
  };
  return { drag, grab };
}

/** Um botão só para mudar de lugar: arrastar com o mouse, ou abrir e escolher para onde vai. */
export function Mover({ name, index, count, grab, move }: { name: string; index: number; count: number; grab: (e: React.PointerEvent<HTMLElement>, moved: () => void) => void; move: (to: number) => void }) {
  const [open, setOpen] = useState(false);
  const dragged = useRef(false);
  const item = "flex h-10 cursor-pointer items-center gap-3 rounded-md px-3 text-sm outline-none data-disabled:cursor-default data-disabled:opacity-40 data-highlighted:bg-raise pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:text-ink-2";
  const first = index === 0;
  const last = index === count - 1;
  return (
    <M.Root open={open} onOpenChange={setOpen} modal={false}>
      <M.Trigger
        aria-label={`Mover ${name}`}
        title="Arraste ou clique para mover"
        className={cn(buttonVariants({ variant: "quiet", size: "icon-sm" }), "cursor-grab touch-none active:cursor-grabbing")}
        onPointerDown={(e) => {
          // O menu abriria já ao apertar, e aí não daria para arrastar.
          e.preventDefault();
          dragged.current = false;
          grab(e, () => (dragged.current = true));
        }}
        onClick={() => !dragged.current && setOpen(true)}
      >
        <GripVertical />
      </M.Trigger>
      <M.Portal>
        <M.Content align="end" sideOffset={6} collisionPadding={16} className="menu-in z-50 w-48 rounded-lg border border-edge bg-pop p-1.5 shadow-[0_24px_60px_-16px_rgb(0_0_0/0.6)]">
          <M.Item className={item} disabled={first} onSelect={() => move(index - 1)}>
            <ArrowUp /> Mover para cima
          </M.Item>
          <M.Item className={item} disabled={last} onSelect={() => move(index + 1)}>
            <ArrowDown /> Mover para baixo
          </M.Item>
          <M.Item className={item} disabled={first} onSelect={() => move(0)}>
            <ArrowUpToLine /> Mover para o topo
          </M.Item>
          <M.Item className={item} disabled={last} onSelect={() => move(count - 1)}>
            <ArrowDownToLine /> Mover para o fim
          </M.Item>
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
