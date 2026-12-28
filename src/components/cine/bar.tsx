"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { BackButton } from "../back-button";
import { Clock, ProfileMenu } from "../console/chrome";
import { Mark } from "../logo";
import { type Me, TABS, useActive } from "../nav";

/** Estação: barra de vidro no topo. Uma luz corre por baixo das abas até a que está aberta. */
export function CineBar({ me }: { me: Me }) {
  const active = useActive();
  const at = TABS.findIndex(active);
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = nav.current;
    if (!box) return;
    const place = () => {
      const link = box.querySelectorAll<HTMLElement>("a")[at];
      if (link) box.style.setProperty("--x", `${link.offsetLeft + link.offsetWidth / 2}px`);
      box.toggleAttribute("data-acesa", Boolean(link));
    };
    place();
    // A letra pode terminar de carregar depois, e a janela muda de largura.
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  }, [at]);
  return (
    <header data-fixed className="cine-barra desk-drag fixed inset-x-0 z-30 hidden items-center lg:flex">
      <div className="flex flex-1 items-center gap-4">
        <Link href="/painel" aria-label="Platin.ai, início" className="rounded-md">
          <Mark className="size-7" />
        </Link>
        <BackButton />
      </div>
      <nav ref={nav} aria-label="Principal" className="cine-abas relative flex h-full">
        <span className="cine-luz" aria-hidden="true" />
        {TABS.map((item, i) => (
          <Link key={item.href} href={item.href} aria-current={i === at ? "page" : undefined} className={cn("relative flex h-11 items-center gap-2.5 self-center rounded-md px-4 xl:px-5", i === at ? "text-ink" : "text-ink-2 hover:text-ink")}>
            <item.icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden="true" />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="flex flex-1 items-center justify-end gap-5">
        <Clock className="text-sm font-medium text-ink-2" />
        <ProfileMenu me={me} />
      </div>
    </header>
  );
}
