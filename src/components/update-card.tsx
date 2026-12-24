"use client";

import { useEffect, useState } from "react";
import { Button } from "./ui/button";

interface Update {
  version: string;
  notes: string[];
}

declare global {
  interface PhoneState {
    on: boolean;
    address?: string;
    link?: string;
    code?: string;
    error?: string;
  }
  interface Window {
    /** Exposto só na janela principal do programa de PC (desktop/src/preload-app.cjs) */
    platifyApp?: {
      phone(): Promise<PhoneState>;
      setPhone(action: "on" | "off" | "renew"): Promise<PhoneState>;
      settings(): void;
      update(): Promise<Update | null>;
      onUpdate(callback: (update: Update) => void): () => void;
      install(): Promise<{ error?: string }>;
      /** Procura versão nova agora. `reached` é falso quando não deu para falar com o GitHub. */
      check(): Promise<{ update: Update | null; reached: boolean } | null>;
      program(): Promise<{ version: string; openAtLogin: boolean } | null>;
      openAtLogin(on: boolean): Promise<boolean | null>;
    };
  }
}

/** Dentro do programa, avisa que há versão nova. Nunca reinicia sem a pessoa pedir: ela pode estar jogando. */
export function UpdateCard() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [later, setLater] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const app = window.platifyApp;
    if (!app?.update) return;
    void app.update().then((u) => u && setUpdate(u));
    return app.onUpdate(setUpdate);
  }, []);

  if (!update || later === update.version) return null;
  const install = async () => {
    setBusy(true);
    setError("");
    const result = await window.platifyApp?.install().catch(() => null);
    if (result && !result.error) return; // o programa fecha sozinho
    setBusy(false);
    setError(result?.error ?? "Não foi possível atualizar agora. Tente de novo.");
  };
  return (
    <section aria-label="Atualização do Platin.ai" className="fixed inset-x-4 bottom-24 z-50 rounded-lg border border-edge bg-pop p-5 sm:left-auto sm:w-[22rem] lg:bottom-6 lg:right-6">
      <div role="status">
        <p className="font-semibold">Platin.ai {update.version} está pronto</p>
        {update.notes.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">
            {update.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" disabled={busy} onClick={install}>
          {busy ? "Atualizando" : "Reiniciar para atualizar"}
        </Button>
        <Button disabled={busy} onClick={() => setLater(update.version)}>
          Depois
        </Button>
      </div>
    </section>
  );
}
