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
  // Quem pula versões não lê a mesma linha duas vezes.
  const more = [...new Set(news.flatMap((n) => n.more))];
  const rest = more.length > 0 && (
    <section aria-labelledby="tambem">
      {changes.length > 0 && (
        <h3 id="tambem" className="mb-3 font-semibold">
          Outras alterações
        </h3>
      )}
      <ul className={cn("list-disc space-y-2 pl-5 text-ink-2 marker:text-blue-ink", changes.length > 0 && "text-sm")}>
        {more.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
  const title = `Novidades da versão ${news[0].version.replace(/\.0$/, "")}`;
  const invite = wasOff && (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border border-line bg-panel p-5">
      <p className="min-w-0" role="status">
        <span className="block font-semibold">{toasts ? "Notificações de conquistas ativadas" : "Notificações de conquistas desativadas"}</span>
        <span className="mt-1 block text-sm text-ink-2">{toasts ? "Exibidas na tela do jogo." : "Somente a notificação da Steam é exibida."}</span>
      </p>
      {!toasts && <Button onClick={() => setToasts(true)}>Ativar</Button>}
    </div>
  );
  const enter = (
    <Button ref={go} variant="primary" onClick={close} className="h-12 px-8 text-base outline-none">
      Continuar
    </Button>
  );
  const focus = (e: Event) => {
    e.preventDefault();
    go.current?.focus({ preventScroll: true });
  };
  // Só texto: uma janela do tamanho dele, no meio da tela. A tela cheia fica para quando há imagens.
  if (!changes.length) {
    return (
      <D.Root open onOpenChange={(open) => !open && close()}>
        <D.Portal>
          <D.Overlay className="fade-in fixed inset-0 z-50 bg-black/70" />
          <D.Content aria-describedby={undefined} onOpenAutoFocus={focus} className="fade-in fixed inset-0 z-[60] m-auto h-fit max-h-[80dvh] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-edge bg-pop p-6 shadow-[0_40px_90px_-40px_#000] sm:p-8">
            <D.Title className="display text-2xl">{title}</D.Title>
            {invite}
            {/* Uma linha só não precisa de marcador. */}
            {more.length === 1 ? <p className="mt-4 text-ink-2">{more[0]}</p> : <div className="mt-6">{rest}</div>}
            <div className="mt-8 flex justify-end">{enter}</div>
          </D.Content>
        </D.Portal>
      </D.Root>
    );
  }
  return (
    <D.Root open onOpenChange={(open) => !open && close()}>
      <D.Portal>
        <D.Content
          aria-describedby={undefined}
          onOpenAutoFocus={focus}
          className="news scroll-hide fade-in fixed inset-0 z-[60] overflow-y-auto"
        >
          <div className="mx-auto flex min-h-full max-w-[96rem] flex-col px-5 pt-[calc(max(var(--top),2.25rem)+1.5rem)] sm:px-12 lg:justify-center lg:pb-14">
            <D.Title className="brutal text-[clamp(2rem,3.6vw,3.25rem)]">{title}</D.Title>
            {invite}
            <div className="mt-8 grid content-start gap-x-12 gap-y-6 lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
              {/* A imagem fica em uma camada só: trocar de item não mexe no resto da tela. */}
              <div className="relative order-first aspect-[16/10] self-start max-lg:max-h-[48dvh] overflow-hidden rounded-lg border border-line bg-panel shadow-[0_40px_90px_-40px_#000] lg:order-last">
                {changes.map((c, i) => (
                  <Image key={c.src} src={c.src} alt={`Captura de tela: ${c.title}`} aria-hidden={i !== at} fill unoptimized priority={i === 0} className={cn("object-cover object-top transition-opacity duration-300", i === at ? "opacity-100" : "opacity-0")} />
                ))}
              </div>
              <div className="flex flex-col gap-8">
                <ul className="-mx-4 space-y-1">
                  {changes.map((c, i) => (
                    <li key={c.src}>
                      <button type="button" aria-pressed={i === at} onClick={() => setAt(i)} onFocus={() => setAt(i)} className={cn("block w-full rounded-md px-4 py-3 text-left transition-colors duration-150", i === at ? "bg-raise" : "text-ink-2 hover:text-ink")}>
                        <span className="block font-semibold">{c.title}</span>
                        {i === at && <span className="mt-1 block text-sm text-ink-2">{c.text}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
                {rest}
              </div>
            </div>
            <div className="sticky bottom-0 mt-auto flex pb-5 pt-6 max-lg:-mx-5 max-lg:bg-linear-to-t max-lg:from-bg max-lg:from-55% max-lg:px-5 sm:max-lg:-mx-12 sm:max-lg:px-12 lg:static lg:mt-2 lg:justify-end lg:pb-0">{enter}</div>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
