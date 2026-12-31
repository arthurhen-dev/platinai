"use client";

import { useEffect, useState } from "react";
import { hasNews } from "@/content/novidades";
import { SettingsRow } from "./page";
import { showNews } from "./whats-new";
import type { Update } from "./desktop-app";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { useInside, useShortcuts, useToasts } from "./use-program";

export function OverlaySettings() {
  const inside = useInside();
  const [toasts, setToasts] = useToasts();
  const keys = useShortcuts();
  if (!inside) return null;
  return (
    <SettingsRow title="Durante o jogo">
      <div className="group-box px-5 sm:px-6">
        {toasts !== undefined && (
          <div className="flex items-center justify-between gap-6 border-b border-line py-4">
            <label htmlFor="avisos" className="min-w-0">
              Notificar conquistas
              <span className="mt-1 block text-sm text-ink-2">Exibe uma notificação na tela do jogo</span>
            </label>
            <Switch id="avisos" checked={toasts} onCheckedChange={setToasts} />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line py-4">
          <span className="min-w-0">
            Conquista fixada
            <span className="mt-1 block text-sm text-ink-2">Escolha o tamanho e a posição na tela</span>
          </span>
          <Button onClick={() => window.platifyApp?.place?.()}>Posicionar</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
          <span className="min-w-0">
            Overlay
            <span className="mt-1 block text-sm text-ink-2">Pressione {keys.toggle} durante o jogo para abrir</span>
          </span>
          <Button onClick={() => window.platifyApp?.settings()}>Configurações de overlay</Button>
        </div>
      </div>
    </SettingsRow>
  );
}

/** O que os amigos veem no Discord. Vale na hora. */
export function DiscordSettings() {
  const inside = useInside();
  const [on, setOn] = useState<boolean>();
  useEffect(() => {
    if (inside) void window.platifyApp!.program().then((p) => setOn(p?.discord));
  }, [inside]);
  if (on === undefined) return null;
  const change = (value: boolean) => {
    setOn(value);
    void window.platifyApp?.discord?.(value).then((now) => now !== null && setOn(now));
  };
  return (
    <SettingsRow title="Discord">
      <div className="group-box flex items-center justify-between gap-6 px-5 py-4 sm:px-6">
        <label htmlFor="discord" className="min-w-0">
          Exibir no perfil do Discord
          <span className="mt-1 block text-sm text-ink-2">Mostra o jogo atual, as conquistas e a próxima conquista fixada</span>
        </label>
        <Switch id="discord" checked={on} onCheckedChange={change} />
      </div>
    </SettingsRow>
  );
}

/** Início com o Windows e versão. Tudo aqui vale na hora, sem botão de salvar. */
export function ProgramSection() {
  const inside = useInside();
  const [program, setProgram] = useState<{ version: string; openAtLogin: boolean } | null>(null);
  const [update, setUpdate] = useState<Update | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!inside) return;
    const app = window.platifyApp!;
    void app.program().then(setProgram);
    void app.update().then(setUpdate);
    return app.onUpdate(setUpdate);
  }, [inside]);

  if (!inside || !program) return null;
  const act = async () => {
    setBusy(true);
    setMessage("");
    if (update) {
      const result = await window.platifyApp!.install().catch(() => null);
      if (result && !result.error && !result.waiting) return; // o programa fecha sozinho
      if (!result?.waiting) setMessage(result?.error ?? "Não foi possível atualizar. Tente novamente.");
    } else {
      const found = await window.platifyApp!.check().catch(() => null);
      if (found?.update) setUpdate(found.update);
      else setMessage(found?.reached ? "Esta é a versão mais recente." : "Não foi possível verificar. Confira sua conexão e tente novamente.");
    }
    setBusy(false);
  };
  const waiting = update?.asked && update.percent !== null;
  const status = update && (update.percent === null ? `Versão ${update.version} disponível.` : `Baixando a versão ${update.version}: ${update.percent}%.`);
  return (
    <SettingsRow title="Programa">
      <div className="group-box px-5 sm:px-6">
        <div className="flex items-center justify-between gap-6 border-b border-line py-4">
          <label htmlFor="iniciar" className="min-w-0">
            {window.platifyApp?.mac ? "Inicializar ao ligar o Mac" : "Inicializar ao ligar o Windows"}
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
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
          <p className="min-w-0" role="status">
            <span className="nums">Versão {program.version}</span>
            {hasNews(program.version) && (
              <button type="button" onClick={() => showNews(program.version)} className="ml-3 text-sm text-ink-2 underline decoration-edge underline-offset-4 hover:text-ink hover:decoration-ink">
                Ver changelogs
              </button>
            )}
            {(message || status) && <span className="nums mt-1 block text-sm text-ink-2">{message || status}</span>}
          </p>
          <Button variant={update ? "primary" : undefined} disabled={busy || waiting} onClick={act}>
            {waiting ? "Instalação automática" : update ? "Atualizar agora" : busy ? "Verificando" : "Verificar atualizações"}
          </Button>
        </div>
      </div>
    </SettingsRow>
  );
}
