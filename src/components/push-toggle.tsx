"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Switch } from "./ui/switch";

type State = "loading" | "on" | "off" | "denied" | "install" | "unsupported";

const bytes = (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const call = async (method: "POST" | "DELETE", body: unknown) => {
  const res = await fetch("/api/avisos", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Não foi possível mudar as notificações.");
};

/** Liga e desliga os avisos neste aparelho. No iPhone, só funciona com o app na Tela de Início. */
export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    const read = async (): Promise<State> => {
      const apple = /iphone|ipad/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      if (apple && !window.matchMedia("(display-mode: standalone)").matches) return "install";
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
      if (Notification.permission === "denied") return "denied";
      const registration = await navigator.serviceWorker.getRegistration();
      return (await registration?.pushManager.getSubscription()) && Notification.permission === "granted" ? "on" : "off";
    };
    read().then(
      (s) => alive && setState(s),
      () => alive && setState("unsupported"),
    );
    return () => {
      alive = false;
    };
  }, []);

  const change = async (on: boolean) => {
    setBusy(true);
    try {
      if (on) {
        // O pedido precisa sair direto do toque; esperar outra coisa antes faz o iPhone recusar.
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "denied" : "off");
          return;
        }
        const registration = await navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey!) });
        try {
          await call("POST", subscription.toJSON());
        } catch (error) {
          await subscription.unsubscribe();
          throw error;
        }
        setState("on");
      } else {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await call("DELETE", { endpoint: subscription.endpoint });
          await subscription.unsubscribe();
        }
        setState("off");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível mudar as notificações.");
    } finally {
      setBusy(false);
    }
  };

  if (!publicKey) return <p className="text-ink-2">As notificações ainda não foram configuradas neste servidor. O passo a passo está no README.</p>;
  if (state === "install") {
    return (
      <p className="text-ink-2">
        No iPhone, as notificações só funcionam com o Platin.ai na Tela de Início. Toque em Compartilhar, depois em “Adicionar à Tela de Início”, abra o app por lá e
        volte aqui.
      </p>
    );
  }
  if (state === "unsupported") return <p className="text-ink-2">Este navegador não recebe notificações. No Android, use o Chrome.</p>;
  return (
    <div>
      <div className="flex items-center justify-between gap-6">
        <label htmlFor="avisos" className="min-w-0">
          Avisar a cada conquista
          <span className="block text-sm text-ink-2">Vale para este aparelho. Chega mesmo com o app fechado.</span>
        </label>
        <Switch id="avisos" checked={state === "on"} disabled={busy || state === "loading" || state === "denied"} onCheckedChange={change} />
      </div>
      {state === "denied" && <p className="mt-3 text-sm text-ink-2">Você bloqueou as notificações do Platin.ai. Libere nas configurações do navegador ou do celular e recarregue esta página.</p>}
    </div>
  );
}
