"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { addToJourney } from "@/app/actions";
import type { Pad } from "@/lib/controle";
import type { Skin } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Mark } from "../logo";
import { BackButton, useBack } from "../back-button";
import { ITEMS, type Me, TABS, useActive } from "../nav";
import { useAction } from "../use-action";
import { Clock, Dock, ProfileMenu, TopBar } from "./chrome";
import { PadButton } from "./buttons";
import { useControls } from "./controls";
import { PadKeyboard } from "./pad-keyboard";

/** O que cada botão faz, com o desenho do controle da pessoa. */
function Hints({ pad, className }: { pad: Pad; className?: string }) {
  return (
    <ul className={cn("flex items-center gap-5 whitespace-nowrap text-sm text-ink-2 max-lg:hidden", className)} aria-label="Botões do controle">
      {(
        [
          [["confirm"], "Abrir"],
          [["back"], "Voltar"],
          [["list"], "Quero platinar"],
          [["search"], "Buscar"],
          [["previous", "next"], "Trocar aba"],
          [["menu"], "Menu"],
        ] as const
      ).map(([buttons, label]) => (
        <li key={label} className="flex items-center gap-1.5">
          {buttons.map((b) => (
            <PadButton key={b} pad={pad} button={b} />
          ))}
          <span className="ml-0.5">{label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Moldura do app. Cada tema tem a sua na tela grande; no celular, todos usam a barra de vidro. */
export function Shell({ skin, me, pad: chosen, children }: { skin: Skin; me: Me; /** Botões escolhidos em Ajustes. Vazio: os do controle ligado */ pad: Pad | null; children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const active = useActive();
  const back = useBack();
  const home = path.startsWith("/painel");
  const glass = skin === "vidro";
  const list = glass ? TABS : ITEMS;
  const at = list.findIndex(active);
  const [, run] = useAction();
  const found = useControls({
    back,
    home: () => router.push("/painel"),
    library: () => router.push("/biblioteca"),
    list: (appId) => run(() => addToJourney(appId), "Na sua lista."),
    section: (step) => router.push(list[(Math.max(0, at) + step + list.length) % list.length].href),
    // No tema principal, fora do Início, as setas continuam rolando a página.
    arrows: !glass || home,
  });
  const pad = found && (chosen ?? found);
  return (
    <div className="console">
      <TopBar me={me} className={glass ? undefined : "lg:hidden"} />
      {skin === "locadora" && <Signs me={me} />}
      {skin === "fliperama" && <Marquee me={me} />}
      {skin === "esmeralda" && <Icons me={me} />}
      <main
        id="conteudo"
        className={cn(
          "mx-auto w-full px-4 pb-32 pt-[calc(6rem+var(--top))] sm:px-8",
          home ? "lg:max-w-none lg:p-0" : "max-w-[80rem] lg:px-12 lg:pb-40 lg:pt-[calc(5.25rem+var(--head)+var(--top))]",
          // As placas penduradas descem mais que as outras barras.
          !home && skin === "locadora" && "lg:pt-[calc(7rem+var(--head)+var(--top))]",
        )}
      >
        {children}
      </main>
      <Dock className={glass ? undefined : "lg:hidden"} hint={glass && pad && <Hints pad={pad} className="rounded-full bg-bg/90 px-5 py-1.5" />} />
      {!glass && pad && (
        <footer data-fixed className="fixed inset-x-0 bottom-0 z-30 hidden h-12 items-center border-t border-line bar px-8 lg:flex">
          <Hints pad={pad} />
        </footer>
      )}
      <PadKeyboard pad={pad ?? "xboxone"} />
    </div>
  );
}

/** Locadora: placas de corredor penduradas no teto. A da seção aberta desce e acende. */
function Signs({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="pointer-events-none fixed inset-x-0 top-0 z-30 hidden items-start justify-between px-10 pt-(--top) lg:flex">
      <span className="veil-top" aria-hidden="true" />
      <nav aria-label="Principal" className="pointer-events-auto flex gap-3">
        <BackButton className="mt-5" />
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
    <header data-fixed className="fixed inset-x-0 top-0 z-30 hidden h-[calc(4rem+var(--top))] items-stretch border-b-2 border-blue bar pl-8 pr-6 pt-(--top) lg:flex">
      <Link href="/painel" aria-label="Platin.ai, início" className="mr-6 flex items-center">
        <Mark className="size-8" />
      </Link>
      <BackButton className="mr-4 self-center" />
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

/** Esmeralda: só ícones, o relógio e o perfil. */
function Icons({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="fixed inset-x-0 top-0 z-30 hidden h-[calc(5rem+var(--top))] items-center gap-6 px-10 pt-(--top) lg:flex">
      <span className="veil-top" aria-hidden="true" />
      <BackButton />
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
      <div className="flex items-center gap-4">
        <Clock />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}
