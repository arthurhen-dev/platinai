"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SettingsRow } from "./page";
import { showNews } from "./whats-new";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";

const never = () => () => {};
/** Só a janela do programa de PC tem o que ajustar aqui. No celular, estas partes não aparecem. */
const useInside = () => useSyncExternalStore(never, () => Boolean(window.platifyApp?.program), () => false);

export function OverlaySettings() {
  if (!useInside()) return null;
  return (
    <SettingsRow title="Configurações de overlay">
      <Button onClick={() => window.platifyApp?.settings()}>
        Atalhos e avisos
      </Button>
    </SettingsRow>
  );
}

/** Início com o Windows e versão. Tudo aqui vale na hora, sem botão de salvar. */
export function ProgramSection() {
  const inside = useInside();
  const [program, setProgram] = useState<{ version: string; openAtLogin: boolean } | null>(null);
  const [ready, setReady] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!inside) return;
    const app = window.platifyApp!;
    void app.program().then(setProgram);
    void app.update().then((u) => u && setReady(u.version));
    return app.onUpdate((u) => setReady(u.version));
  }, [inside]);

  if (!inside || !program) return null;
  const act = async () => {
    setBusy(true);
    setMessage("");
    if (ready) {
      const result = await window.platifyApp!.install().catch(() => null);
      if (result && !result.error) return; // o programa fecha sozinho
      setMessage(result?.error ?? "Não foi possível atualizar agora.");
    } else {
      const found = await window.platifyApp!.check().catch(() => null);
      if (found?.update) setReady(found.update.version);
      else setMessage(found?.reached ? "Você já está na versão mais recente." : "Não deu para conferir agora. Veja sua internet e tente de novo.");
    }
    setBusy(false);
  };
  return (
    <SettingsRow title="Programa">
      <div className="group-box px-4">
        <div className="flex items-center justify-between gap-6 border-b border-line py-3.5">
          <label htmlFor="iniciar" className="min-w-0">
            Inicializar ao ligar o Windows
          </label>
          <Switch
            id="iniciar"
            checked={program.openAtLogin}
            onCheckedChange={(on) => {
              setProgram({ ...program, openAtLogin: on });
              void window.platifyApp!.openAtLogin(on).then((now) => now !== null && setProgram((p) => p && { ...p, openAtLogin: now }));
            }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3.5">
          <p className="min-w-0" role="status">
            <span className="nums">Versão {program.version}</span>
            <button type="button" onClick={() => showNews(program.version)} className="ml-3 text-sm text-ink-2 underline decoration-edge underline-offset-4 hover:text-ink hover:decoration-ink">
              Ver novidades
            </button>
            {(message || ready) && <span className="nums block text-sm text-ink-2">{message || `A versão ${ready} está pronta.`}</span>}
          </p>
          <Button variant={ready ? "primary" : undefined} disabled={busy} onClick={act}>
            {ready ? "Reiniciar para atualizar" : busy ? "Procurando" : "Procurar atualização"}
          </Button>
        </div>
      </div>
    </SettingsRow>
  );
}
