"use client";

import Image from "next/image";
import { Dialog as D } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { type News, newsSince } from "@/content/novidades";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { useToasts } from "./use-program";

const OPEN_EVENT = "platin:novidades";
/** Abre a mesma tela de novo, a partir de Ajustes. */
export const showNews = (version: string) => dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: version }));

/** Na primeira abertura depois de atualizar, o que mudou cobre o app. */
export function WhatsNew() {
  const [news, setNews] = useState<News[]>([]);
  const [at, setAt] = useState(0);
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const show = (list: News[]) => {
      setAt(0);
      setNews(list);
    };
    // O app termina de montar por baixo antes de a tela cobrir tudo.
    let timer = 0;
    void window.platifyApp?.news?.().then((n) => n && (timer = window.setTimeout(() => show(newsSince(n.from ?? "1.2.2", n.to)), 500)));
    const again = (e: Event) => show(newsSince(null, (e as CustomEvent<string>).detail));
    addEventListener(OPEN_EVENT, again);
    return () => {
      clearTimeout(timer);
      removeEventListener(OPEN_EVENT, again);
    };
  }, []);
  const [toasts, setToasts] = useToasts();
  // Só quem está com o aviso desligado vê o convite. Depois de ligar, a resposta fica no lugar.
  const [wasOff, setWasOff] = useState(false);
  if (toasts === false && !wasOff) setWasOff(true);
  if (!news.length) return null;

  const close = () => {
    window.platifyApp?.newsSeen();
    setNews([]);
  };
  const changes = news.flatMap((n) => n.changes.map((c) => ({ ...c, src: `/novidades/${n.version}/${c.image}` })));
  const more = news.flatMap((n) => n.more);
  const rest = more.length > 0 && (
    <section aria-labelledby="tambem">
      {changes.length > 0 && (
        <h3 id="tambem" className="mb-2 font-semibold">
          Também mudou
        </h3>
      )}
      <ul className={cn("list-disc space-y-2 pl-4 text-ink-2 marker:text-blue-ink", changes.length > 0 ? "text-sm" : "text-lg")}>
        {more.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
  return (
    <D.Root open onOpenChange={(open) => !open && close()}>
      <D.Portal>
        <D.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            go.current?.focus({ preventScroll: true });
          }}
          className="news scroll-hide fade-in fixed inset-0 z-[60] overflow-y-auto"
        >
          <div className={cn("mx-auto flex min-h-full flex-col px-5 pt-[calc(var(--top)+1rem)] sm:px-10", changes.length ? "max-w-[96rem]" : "max-w-[44rem] justify-center")}>
            <D.Title className="brutal text-[clamp(2rem,3.6vw,3.25rem)]">Novidades da versão {news[0].version.replace(/\.0$/, "")}</D.Title>
            {wasOff && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border border-line bg-panel p-4">
                <p className="min-w-0" role="status">
                  <span className="block font-semibold">{toasts ? "Aviso de conquista ligado" : "O aviso de conquista está desligado neste PC"}</span>
                  <span className="block text-sm text-ink-2">{toasts ? "Ele aparece na tela quando você faz uma." : "Hoje só a notificação da Steam aparece."}</span>
                </p>
                {!toasts && <Button onClick={() => setToasts(true)}>Ligar aviso</Button>}
              </div>
            )}
            {changes.length > 0 ? (
              <div className="mt-6 grid flex-1 content-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
                {/* A imagem fica em uma camada só: trocar de item não mexe no resto da tela. */}
                <div className="relative order-first aspect-[16/10] self-start max-lg:max-h-[48dvh] overflow-hidden rounded-lg border border-line bg-panel shadow-[0_40px_90px_-40px_#000] lg:order-last">
                  {changes.map((c, i) => (
                    <Image key={c.src} src={c.src} alt={`Print do app: ${c.title}`} aria-hidden={i !== at} fill unoptimized priority={i === 0} className={cn("object-cover object-top transition-opacity duration-300", i === at ? "opacity-100" : "opacity-0")} />
                  ))}
                </div>
                <div className="flex flex-col gap-6">
                  <ul className="-mx-3 space-y-1">
                    {changes.map((c, i) => (
                      <li key={c.src}>
                        <button type="button" aria-pressed={i === at} onClick={() => setAt(i)} onFocus={() => setAt(i)} className={cn("block w-full rounded-md px-3 py-2.5 text-left transition-colors duration-150", i === at ? "bg-raise" : "text-ink-2 hover:text-ink")}>
                          <span className="block font-semibold">{c.title}</span>
                          {i === at && <span className="mt-0.5 block text-sm text-ink-2">{c.text}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {rest}
                </div>
              </div>
            ) : (
              <div className="mt-6">{rest}</div>
            )}
            <div className={cn("sticky bottom-0 mt-auto flex pb-5 pt-4", changes.length > 0 && "max-lg:-mx-5 max-lg:bg-linear-to-t max-lg:from-bg max-lg:from-55% max-lg:px-5 lg:justify-end")}>
              <Button ref={go} variant="primary" onClick={close} className="h-12 px-8 text-base">
                Continuar
              </Button>
            </div>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
