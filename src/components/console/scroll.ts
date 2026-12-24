import { glide, push } from "./carousel";

/** Mais macia que o giro das capas: aqui é a tela inteira que anda, e o olho precisa acompanhar. */
const STIFF = 9;

/** As animações do app estão desligadas, em Ajustes ou no aparelho. */
export const still = () => {
  const { motion } = document.documentElement.dataset;
  return motion === "off" || (motion !== "on" && matchMedia("(prefers-reduced-motion: reduce)").matches);
};

type Axis = "scrollLeft" | "scrollTop";
interface Ride {
  pos: number;
  speed: number;
  target: number;
  /** O que a página mostrava no último quadro. Se mudou sem ser por aqui, a pessoa rolou: a mão dela manda. */
  shown: number;
}
const rides = new Map<Element, Partial<Record<Axis, Ride>>>();
let frame = 0;
let last = 0;

function step(now: number) {
  // A hora do quadro pode ser um pouco anterior à do toque que começou a rolagem: sem o zero, ela sairia para trás.
  const seconds = Math.min(0.05, Math.max(0, now - last) / 1000);
  last = now;
  for (const [box, axes] of rides) {
    for (const axis of ["scrollLeft", "scrollTop"] as const) {
      const ride = axes[axis];
      if (!ride) continue;
      if (Math.abs(box[axis] - ride.shown) > 2) {
        delete axes[axis];
        continue;
      }
      Object.assign(ride, glide(ride, seconds, STIFF));
      const done = Math.abs(ride.pos - ride.target) < 0.5 && Math.abs(ride.speed) < 20;
      box.scrollTo({ [axis === "scrollTop" ? "top" : "left"]: done ? ride.target : ride.pos, behavior: "instant" });
      ride.shown = box[axis];
      if (done) delete axes[axis];
    }
    if (!axes.scrollLeft && !axes.scrollTop) rides.delete(box);
  }
  frame = rides.size ? requestAnimationFrame(step) : 0;
}

/**
 * Desliza até `to`. Pedido novo no meio do caminho só muda o destino: a rolagem segue de onde está, na velocidade em que está.
 * É própria, e não a do navegador, porque a dele recomeça a cada toque e some com os efeitos de animação do Windows desligados.
 */
export function slideTo(box: Element, axis: Axis, to: number) {
  const max = axis === "scrollTop" ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth;
  const target = Math.round(Math.max(0, Math.min(max, to)));
  const axes = rides.get(box) ?? {};
  const ride = axes[axis];
  if (still()) {
    delete axes[axis];
    return box.scrollTo({ [axis === "scrollTop" ? "top" : "left"]: target, behavior: "instant" });
  }
  const now = box[axis];
  if (!ride && Math.abs(now - target) < 1) return;
  axes[axis] = ride ? { ...ride, target, speed: ride.speed + push(target - ride.target, STIFF) } : { pos: now, speed: push(target - now, STIFF), target, shown: now };
  rides.set(box, axes);
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(step);
  }
}

/** Para onde a página está indo. Parada, onde ela está. */
export const heading = (box: Element) => rides.get(box)?.scrollTop?.target ?? box.scrollTop;

/** Leva o elemento ao meio da tela e ao meio de cada lista que rola em volta dele. */
export function center(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  for (let box = el.parentElement; box && box !== document.body; box = box.parentElement) {
    const style = getComputedStyle(box);
    const view = box.getBoundingClientRect();
    if (/auto|scroll/.test(style.overflowX) && box.scrollWidth > box.clientWidth + 1) slideTo(box, "scrollLeft", box.scrollLeft + r.left + r.width / 2 - (view.left + view.width / 2));
    if (/auto|scroll/.test(style.overflowY) && box.scrollHeight > box.clientHeight + 1) slideTo(box, "scrollTop", box.scrollTop + r.top + r.height / 2 - (view.top + view.height / 2));
    // Janela aberta por cima: a página de trás não se mexe.
    if (style.position === "fixed") return;
  }
  slideTo(document.documentElement, "scrollTop", scrollY + r.top + r.height / 2 - innerHeight / 2);
}
