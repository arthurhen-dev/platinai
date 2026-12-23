"use client";

import { Download, Share } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "./ui/button";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
}
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function ServiceWorker() {
  const router = useRouter();
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator && !window.platify && !window.platifyApp) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    // Chegou o aviso de uma conquista com o app aberto: atualiza a tela.
    const onMessage = (e: MessageEvent) => e.data === "conquista" && router.refresh();
    navigator.serviceWorker?.addEventListener("message", onMessage);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as InstallEvent;
      notify();
    };
    const onInstalled = () => {
      deferred = null;
      notify();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      navigator.serviceWorker?.removeEventListener("message", onMessage);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [router]);
  return null;
}

/** Instala pelo navegador quando ele permite; no iPhone mostra o caminho manual. */
export function InstallApp() {
  const event = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => deferred,
    () => null,
  );
  const [platform, setPlatform] = useState<"ios" | "installed" | "other" | null>(null);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só o navegador sabe a plataforma
    setPlatform(standalone ? "installed" : /iphone|ipad/i.test(navigator.userAgent) ? "ios" : "other");
  }, []);
  if (platform === "installed") return <p className="text-sm text-ink-2">Você já está usando o app instalado.</p>;
  if (event) {
    return (
      <Button variant="primary" onClick={() => event.prompt()}>
        <Download /> Instalar no aparelho
      </Button>
    );
  }
  return (
    <p className="text-sm text-ink-2">
      {platform === "ios" ? (
        <>
          No Safari, toque em Compartilhar <Share className="inline size-4 align-text-bottom" aria-hidden="true" /> e depois em “Adicionar à Tela de Início”.
        </>
      ) : (
        "No Chrome do celular, abra o menu do navegador e toque em “Instalar app” ou “Adicionar à tela inicial”."
      )}
    </p>
  );
}
