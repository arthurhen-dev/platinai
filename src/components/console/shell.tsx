"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Skin } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Mark } from "../logo";
import { BackButton, useBack } from "../back-button";
import { ITEMS, type Me, TABS, useActive } from "../nav";
import { Clock, Dock, ProfileMenu, TopBar } from "./chrome";
import { useControls } from "./controls";

/** Os quatro botões do controle vistos de cima, com o que vale aceso: serve para qualquer marca. */
function Pad({ on }: { on: "down" | "right" }) {
  const dots = { up: [9, 3], right: [15, 9], down: [9, 15], left: [3, 9] } as const;
  return (
    <svg viewBox="0 0 18 18" className="size-6" aria-hidden="true">
      {Object.entries(dots).map(([k, [x, y]]) => (
        <circle key={k} cx={x} cy={y} r="2.6" fill={k === on ? "var(--color-cta)" : "none"} stroke={k === on ? "var(--color-cta)" : "var(--color-ink-3)"} />
      ))}
    </svg>
  );
}

function Hints() {
  return (
    <p className="flex items-center gap-5 text-sm text-ink-2 max-lg:hidden">
      <span className="flex items-center gap-2">
        <Pad on="down" /> Abrir
      </span>
      <span className="flex items-center gap-2">
        <Pad on="right" /> Voltar
      </span>
      <span>
        <kbd className="rounded-sm border border-edge px-1.5 font-sans text-xs">L1</kbd> <kbd className="rounded-sm border border-edge px-1.5 font-sans text-xs">R1</kbd> Trocar
      </span>
    </p>
  );
}

/** Moldura do app. Cada tema tem a sua na tela grande; no celular, todos usam a barra de vidro. */
export function Shell({ skin, me, children }: { skin: Skin; me: Me; children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const active = useActive();
  const back = useBack();
  const home = path.startsWith("/painel");
  const glass = skin === "vidro";
  const list = glass ? TABS : ITEMS;
  const at = list.findIndex(active);
  const pad = useControls({
    back,
    section: (step) => router.push(list[(Math.max(0, at) + step + list.length) % list.length].href),
    // No tema principal, fora do Início, as setas continuam rolando a página.
    arrows: !glass || home,
  });
  return (
    <div className="console">
      <TopBar me={me} className={glass ? undefined : "lg:hidden"} />
      {skin === "locadora" && <Signs me={me} />}
      {skin === "fliperama" && <Marquee me={me} />}
      {skin === "esmeralda" && <Icons me={me} />}
      <main
        id="conteudo"
        className={cn(
          "mx-auto w-full px-4 pb-32 pt-24 sm:px-8",
          home ? "lg:max-w-none lg:p-0" : "max-w-[80rem] lg:px-12 lg:pb-40 lg:pt-32",
        )}
      >
        <BackButton />
        {children}
      </main>
      <Dock className={glass ? undefined : "lg:hidden"} hint={glass && pad && <Hints />} />
      {!glass && pad && (
        <footer data-fixed className="fixed inset-x-0 bottom-0 z-30 hidden h-12 items-center border-t border-line bar px-8 lg:flex">
          <Hints />
        </footer>
      )}
    </div>
  );
}

/** Locadora: placas de corredor penduradas no teto. A da seção aberta desce e acende. */
function Signs({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="pointer-events-none fixed inset-x-0 top-0 z-30 hidden items-start justify-between px-10 lg:flex">
      <span className="veil-top absolute inset-0 -z-10 h-32" aria-hidden="true" />
      <nav aria-label="Principal" className="pointer-events-auto flex gap-3">
        {ITEMS.map((item) => {
          const on = active(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "sign relative rounded-sm px-4 py-2 text-[0.9375rem] font-bold transition-[margin,background-color] duration-300",
                on ? "mt-11 bg-cta text-on-cta" : "mt-6 bg-pop text-ink-2 hover:mt-8 hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="pointer-events-auto flex items-center gap-4 pt-5">
        <Clock />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}

/** Fliperama: letreiro de máquina, com a aba aberta em corte diagonal. */
function Marquee({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="fixed inset-x-0 top-0 z-30 hidden h-16 items-stretch border-b-2 border-blue bar pl-8 pr-6 lg:flex">
      <Link href="/painel" aria-label="Platin.ai, início" className="mr-6 flex items-center">
        <Mark className="size-8" />
      </Link>
      <nav aria-label="Principal" className="flex min-w-0 flex-1">
        {ITEMS.map((item) => {
          const on = active(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={cn("display flex -skew-x-12 items-center px-5 text-[0.9375rem]", on ? "bg-cta text-on-cta" : "text-ink-2 hover:bg-raise hover:text-ink")}
            >
              <span className="skew-x-12 whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-4">
        <Clock />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}

/** Esmeralda: só ícones, o perfil e o relógio. */
function Icons({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="fixed inset-x-0 top-0 z-30 hidden h-20 items-center gap-6 px-10 lg:flex">
      <span className="veil-top absolute inset-0 -z-10 h-28" aria-hidden="true" />
      <ProfileMenu me={me} />
      <nav aria-label="Principal" className="flex flex-1 items-center gap-1">
        {TABS.map((item) => {
          const on = active(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              aria-label={item.label}
              aria-current={on ? "page" : undefined}
              className={cn("flex h-11 items-center gap-2.5 rounded-md px-3 transition-colors", on ? "text-blue-ink" : "text-ink-3 hover:text-ink")}
            >
              <item.icon className="size-[1.375rem]" aria-hidden="true" />
              {on && <span className="text-[0.9375rem] font-medium text-ink">{item.label}</span>}
            </Link>
          );
        })}
      </nav>
      <Clock />
    </header>
  );
}
