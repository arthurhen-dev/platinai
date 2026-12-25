"use client";

import { RefreshCw } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { deleteAccount, leaveEverywhere, savePreferences } from "@/app/actions";
import type { Preferences } from "@/lib/types";
import { SORTS } from "./library";
import { leave } from "./nav";
import { useSync } from "./sync";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Input, Select } from "./ui/field";
import { Switch } from "./ui/switch";
import { useAction } from "./use-action";

const SWITCHES: { key: "autoSync" | "celebrations"; label: string; help?: string }[] = [
  { key: "autoSync", label: "Atualizar jogos ao abrir", help: "Uma vez por dia." },
  { key: "celebrations", label: "Animação de platina" },
];

export function PreferencesForm({ prefs }: { prefs: Preferences }) {
  const [values, setValues] = useState(prefs);
  const [, run] = useAction();
  const save = (patch: Partial<Preferences>) => {
    setValues((v) => ({ ...v, ...patch }));
    run(() => savePreferences(patch));
  };
  return (
    <div className="group-box px-4 [&>*:last-child]:border-b-0">
      {SWITCHES.map((s) => (
        <div key={s.key} className="flex items-center justify-between gap-6 border-b border-line py-4">
          <label htmlFor={s.key} className="min-w-0">
            {s.label}
            {s.help && <span className="block text-sm text-ink-2">{s.help}</span>}
          </label>
          <Switch id={s.key} checked={values[s.key]} onCheckedChange={(v) => save({ [s.key]: v })} />
        </div>
      ))}
      <label className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4">
        Ordem da biblioteca
        <Select wrap="w-60" value={values.librarySort} onChange={(e) => save({ librarySort: e.target.value as Preferences["librarySort"] })}>
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
      </label>
    </div>
  );
}

export function FullSync() {
  const { running, done, total, start } = useSync();
  return (
    <Button disabled={running} onClick={() => start({ full: true })}>
      <RefreshCw className={running ? "animate-spin" : undefined} />
      <span className="nums">{running ? (total ? `Atualizando ${done} de ${total}` : "Atualizando") : "Atualizar jogos"}</span>
    </Button>
  );
}

export function LeaveButton({ demo }: { demo: boolean }) {
  return <Button onClick={leave}>{demo ? "Sair da demonstração" : "Sair"}</Button>;
}

export function LeaveEverywhere() {
  const [pending, run] = useAction();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        run(
          leaveEverywhere,
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          () => window.location.assign("/"),
        )
      }
    >
      Sair de todos os aparelhos
    </Button>
  );
}

const never = () => () => {};

/** Repete o login para trazer a lista completa. Só o programa de PC consegue: ele lê a página de jogos da própria Steam. */
export function GameList() {
  const inside = useSyncExternalStore(never, () => Boolean(window.platifyApp), () => false);
  if (!inside) return null;
  return (
    <Button asChild>
      <a href="/api/auth/steam?lista=1">Buscar jogos ausentes</a>
    </Button>
  );
}

/** O botão abre o login da Steam: a pessoa sabe antes de apertar. */
export function GameListNote() {
  const inside = useSyncExternalStore(never, () => Boolean(window.platifyApp), () => false);
  return inside ? <p className="mt-3 text-sm text-ink-2">A busca de jogos ausentes requer login na Steam.</p> : null;
}

export function DeleteAccount({ demo, local }: { demo: boolean; local?: boolean }) {
  const [text, setText] = useState("");
  const [pending, run] = useAction();
  return (
    <>
      <p className="mb-4 text-ink-2">
        {demo
          ? "Remove os registros desta demonstração."
          : local
            ? "Remove listas, metas e histórico deste PC."
            : "Remove a conta, as listas e o histórico. A Steam não é alterada."}
      </p>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="danger">Excluir meus dados</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle className="display pr-10 text-lg">{local ? "Excluir dados do Platin.ai?" : "Excluir sua conta?"}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-2">{local ? "Listas, metas e histórico serão apagados e a Steam será desconectada. As conquistas na Steam não serão alteradas." : "Conta, listas e histórico serão apagados. As conquistas na Steam não serão alteradas."} Esta ação não pode ser desfeita.</DialogDescription>
          <form
            className="mt-5 grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () => deleteAccount(text),
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                () => window.location.assign("/"),
              );
            }}
          >
            <label className="grid gap-2 text-sm">
              Digite EXCLUIR para confirmar
              <Input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
            </label>
            <Button type="submit" variant="danger" disabled={pending || text !== "EXCLUIR"}>
              Excluir meus dados
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
