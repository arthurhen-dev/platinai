"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useRef } from "react";
import { addToJourney } from "@/app/actions";
import type { Pad } from "@/lib/controle";
import type { Skin } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Mark } from "../logo";
import { BackButton, BackRow, useBack } from "../back-button";
import { Heading, type Me, TABS, useActive } from "../nav";
import { useAction } from "../use-action";
import { Clock, Dock, ProfileMenu, TopBar } from "./chrome";
import { PadButton } from "./buttons";
import { CurrentPad } from "./pad-hint";
import { useControls } from "./controls";
import { PadKeyboard } from "./pad-keyboard";
import { PadSetup } from "./pad-setup";

/** O que cada botão faz, com o desenho do controle da pessoa. */
function Hints({ pad, className }: { pad: Pad; className?: string }) {
  return (
    <ul className={cn("flex items-center gap-6 whitespace-nowrap text-sm text-ink-2 max-lg:hidden", className)} aria-label="Botões do controle">
      {(
        [
          [["confirm"], "Abrir"],
          [["back"], "Voltar"],
          [["list"], "Quero platinar"],
          [["search"], "Buscar"],
          [["previous", "next"], "Trocar de aba"],
          [["menu"], "Menu"],
        ] as const
      ).map(([buttons, label]) => (
        <li key={label} className="flex items-center gap-2">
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
  const back = useBack();
  const home = path.startsWith("/painel");
  const glass = skin === "vidro";
  const [heading, head] = useOptimistic<string | null, string>(null, (_, to) => to);
  // Apertar várias vezes seguidas conta da última aba pedida, e não da que ainda está na tela.
  const asked = useRef<string | null>(null);
  useEffect(() => {
    asked.current = null;
  }, [path]);
  const open = (href: string) => {
    asked.current = href;
    startTransition(() => {
      head(href);
      router.push(href);
    });
  };
  const [, run] = useAction();
  const found = useControls({
    back,
    path,
    home: () => !home && open("/painel"),
    settings: () => (path.startsWith("/configuracoes") ? back() : open("/configuracoes")),
    library: () => open("/biblioteca"),
    list: (appId) => run(() => addToJourney(appId), "Jogo adicionado à lista."),
    section: (step) => {
      const from = asked.current ?? path;
      const at = TABS.findIndex((item) => from.startsWith(item.href) || Boolean(item.also && from.startsWith(item.also)));
      // Fora das abas, como em Ajustes: para a direita começa na primeira, para a esquerda na última.
      open(TABS[at < 0 ? (step > 0 ? 0 : TABS.length - 1) : (at + step + TABS.length) % TABS.length].href);
    },
    // No tema principal, fora do Início, as setas continuam rolando a página.
    arrows: !glass || home,
  });
  const pad = found && (chosen ?? found);
  return (
    <Heading value={heading}>
      <CurrentPad value={pad}>
        <div className="console">
          <TopBar me={me} className={glass ? undefined : "lg:hidden"} />
          {skin === "locadora" && <Signs me={me} />}
          {skin === "fliperama" && <Marquee me={me} />}
          {skin === "esmeralda" && <Icons me={me} />}
          {skin === "estacao" && <Lines me={me} />}
          {skin === "vapor" && <Pipes me={me} />}
          <main
            id="conteudo"
            className={cn(
              "mx-auto w-full px-4 pb-32 pt-[calc(6rem+var(--top))] sm:px-8",
              // Em monitor grande a página acompanha a tela, até onde ainda dá para olhar tudo sem virar a cabeça.
              home ? "lg:max-w-none lg:p-0" : "lg:px-12 lg:pb-40 lg:pt-(--pad)",
              // Páginas de lista, uma coisa embaixo da outra: linha comprida demais separa o nome do que vem no fim dela.
              !home && (path.startsWith("/configuracoes") ? "max-w-[58rem]" : /^\/(jornada|estatisticas)/.test(path) ? "max-w-[80rem]" : "max-w-[clamp(80rem,74vw,126rem)]"),
              // As placas penduradas descem mais que as outras barras.
              !home && skin === "locadora" && "lg:[--pad:calc(7rem+var(--head)+var(--top))]",
            )}
          >
            {!home && <BackRow />}
            {children}
          </main>
          <Dock className={glass ? undefined : "lg:hidden"} hint={glass && pad && <Hints pad={pad} className="rounded-full bg-bg/90 px-5 py-1.5" />} />
          {!glass && pad && (
            <footer data-fixed className="fixed inset-x-0 bottom-0 z-30 hidden h-12 items-center border-t border-line bar px-8 lg:flex">
              <Hints pad={pad} />
            </footer>
          )}
          <PadKeyboard pad={pad ?? "xboxone"} />
          <PadSetup pad={pad ?? chosen ?? "xboxone"} />
        </div>
      </CurrentPad>
    </Heading>
  );
}

/** Locadora: placas de corredor penduradas no teto. A da seção aberta desce e acende. */
function Signs({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="pointer-events-none fixed inset-x-0 top-0 z-30 hidden items-start justify-between px-10 pt-(--top) lg:flex">
      <span className="veil-top" aria-hidden="true" />
      <div className="pointer-events-auto flex items-start gap-6">
        <nav aria-label="Principal" className="flex gap-3">
          {TABS.map((item) => {
            const on = active(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "sign relative rounded-sm px-4 py-2 text-sm font-bold transition-[margin,background-color] duration-300",
                  on ? "mt-11 bg-cta text-on-cta" : "mt-6 bg-pop text-ink-2 hover:mt-10 hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <BackButton className="mt-6" />
      </div>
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
      <nav aria-label="Principal" className="mr-6 flex min-w-0">
        {TABS.map((item) => {
          const on = active(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={cn("display flex -skew-x-12 items-center px-5 text-sm", on ? "bg-cta text-on-cta" : "text-ink-2 hover:bg-raise hover:text-ink")}
            >
              <span className="skew-x-12 whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center">
        <BackButton />
      </div>
      <div className="ml-auto flex items-center gap-4">
        <Clock />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}

/** Esmeralda: só ícones, o relógio e o perfil. O nome aparece na aba aberta. */
function Icons({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="fixed inset-x-0 top-0 z-30 hidden h-[calc(5rem+var(--top))] items-center gap-6 px-10 pt-(--top) lg:flex">
      <span className="veil-top" aria-hidden="true" />
      <nav aria-label="Principal" className="-ml-3 flex items-center gap-1">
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
              {on && <span className="text-base font-medium text-ink">{item.label}</span>}
            </Link>
          );
        })}
      </nav>
      <BackButton />
      <div className="ml-auto flex items-center gap-4">
        <Clock />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}

/** Estação: as abas são paradas de uma linha, no centro. A aberta fica acesa. */
function Lines({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="fixed inset-x-0 top-0 z-30 hidden h-[calc(5rem+var(--top))] items-center justify-between px-10 pt-(--top) lg:flex">
      <span className="veil-top" aria-hidden="true" />
      <div className="flex flex-1 items-center gap-5">
        <Link href="/painel" aria-label="Platin.ai, início">
          <Mark className="size-7" />
        </Link>
        <BackButton />
      </div>
      <nav aria-label="Principal" className="relative flex">
        <span className="absolute inset-x-12 bottom-[0.6875rem] h-0.5 bg-ink/22" aria-hidden="true" />
        {TABS.map((item) => {
          const on = active(item);
          return (
            <Link key={item.href} href={item.href} aria-current={on ? "page" : undefined} className={cn("relative flex w-28 flex-col items-center gap-2 rounded-md pb-1.5 pt-1 text-[0.9375rem] transition-colors", on ? "font-semibold text-ink" : "text-ink-2 hover:text-ink")}>
              {item.label}
              <span className={cn("size-3 rounded-full border-2 border-bg transition-[scale,background-color] duration-200", on ? "scale-150 bg-blue" : "bg-ink-3")} aria-hidden="true" />
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-1 items-center justify-end gap-4">
        <Clock />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}

/** Vapor: barra fina com as abas à esquerda e um traço aceso na aberta. */
function Pipes({ me }: { me: Me }) {
  const active = useActive();
  return (
    <header data-fixed className="fixed inset-x-0 top-0 z-30 hidden h-[calc(4rem+var(--top))] items-stretch border-b border-line bar pl-6 pr-6 pt-(--top) lg:flex">
      <Link href="/painel" aria-label="Platin.ai, início" className="mr-5 flex items-center">
        <Mark className="size-7" />
      </Link>
      <nav aria-label="Principal" className="mr-6 flex min-w-0">
        {TABS.map((item) => {
          const on = active(item);
          return (
            <Link key={item.href} href={item.href} aria-current={on ? "page" : undefined} className={cn("relative flex items-center gap-2 px-4 text-[0.9375rem] transition-colors", on ? "font-semibold text-ink" : "text-ink-2 hover:text-ink")}>
              <item.icon className={cn("size-[1.125rem]", on && "text-blue-ink")} aria-hidden="true" />
              {item.label}
              {on && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-blue" aria-hidden="true" />}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center">
        <BackButton />
      </div>
      <div className="ml-auto flex items-center gap-4">
        <Clock />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}
