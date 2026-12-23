"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";

interface SyncState {
  running: boolean;
  done: number;
  total: number;
}
interface SyncApi extends SyncState {
  mode: "steam" | "demo";
  start: (options?: { full?: boolean; quiet?: boolean }) => Promise<void>;
  startGame: (appId: number) => Promise<void>;
}
const Context = createContext<SyncApi | null>(null);
export const useSync = () => {
  const api = useContext(Context);
  if (!api) throw new Error("useSync precisa do SyncProvider");
  return api;
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(url: string) {
  const res = await fetch(url, { method: "POST" });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Não deu para atualizar. Tente de novo.");
  return body;
}

export function SyncProvider({ mode, auto, children }: { mode: "steam" | "demo"; auto: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<SyncState>({ running: false, done: 0, total: 0 });
  const busy = useRef(false);

  const batches = useCallback(
    async (total: number) => {
      let done = 0;
      let waits = 0;
      const sum = { completed: [] as string[], privateGames: 0, failed: 0 };
      for (;;) {
        const r = await post("/api/sync/achievements");
        if (r.status === "busy") {
          // Outra janela já está sincronizando esta conta: mostra aqui o que ela for trazendo.
          if (++waits > 200) return sum;
          await wait(3000);
          router.refresh();
          continue;
        }
        done += r.processed;
        sum.completed.push(...r.completed);
        sum.privateGames += r.privateGames;
        sum.failed += r.failed;
        setState({ running: true, done, total: Math.max(total, done + r.remaining) });
        if (!r.more && !r.wait && (r.remaining === 0 || r.processed === 0)) return sum;
        router.refresh();
        // A Steam pediu calma. O que já está na tela continua valendo.
        if (r.wait) await wait(r.wait * 1000);
      }
    },
    [router],
  );

  const guard = useCallback(
    async (work: () => Promise<void>) => {
      if (busy.current) return;
      busy.current = true;
      setState({ running: true, done: 0, total: 0 });
      try {
        await work();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Não deu para atualizar.");
      } finally {
        busy.current = false;
        setState({ running: false, done: 0, total: 0 });
        router.refresh();
      }
    },
    [router],
  );

  const start = useCallback(
    ({ full = false, quiet = false } = {}) =>
      guard(async () => {
        // Em segundo plano, um recarregamento logo depois do outro só continua a fila que já existe.
        const library = () =>
          post(`/api/sync/library${full ? "?completa=1" : ""}`).catch((error) => {
            if (quiet) return { status: "ok", pending: 1 };
            throw error;
          });
        let lib = await library();
        // Logo depois de ligar a Steam, a primeira leitura já está em andamento: espera a vez em vez de desistir.
        for (let i = 0; lib.status === "busy" && i < 10; i++) {
          await wait(3000);
          lib = await library();
        }
        if (lib.status === "private") {
          toast.error("A Steam não mostrou seus jogos. Deixe “Detalhes dos jogos” público e atualize de novo.");
          return;
        }
        if (lib.status === "busy") {
          if (!quiet) toast("Já estamos atualizando.");
          return;
        }
        // A lista de jogos já existe; as conquistas chegam aos poucos.
        if (lib.pending > 0) router.refresh();
        const sum = lib.pending > 0 ? await batches(lib.pending) : null;
        if (sum?.privateGames) toast.error("Alguns jogos ficaram de fora porque seu perfil está privado na Steam.");
        else if (sum?.failed && !quiet) toast.warning(`Alguns jogos não responderam (${sum.failed}). Eles entram na próxima atualização.`);
        else if (!quiet) toast.success("Jogos atualizados.");
      }),
    [guard, batches, router],
  );

  // Um jogo só não espera a leitura da biblioteca, que pode estar em andamento.
  const startGame = useCallback(
    async (appId: number) => {
      try {
        const r = await post(`/api/sync/achievements?jogo=${appId}`);
        if (r.status === "busy") toast("Já estamos atualizando.");
        else if (r.privateGames) toast.error("Seu perfil está privado na Steam.");
        else if (r.failed) toast.error("A Steam não respondeu para este jogo. Tente de novo.");
        else toast.success("Conquistas atualizadas.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Não deu para atualizar.");
      }
      router.refresh();
    },
    [router],
  );

  const fired = useRef(false);
  useEffect(() => {
    if (!auto || fired.current) return;
    fired.current = true;
    void start({ quiet: true });
  }, [auto, start]);

  return <Context.Provider value={{ ...state, mode, start, startGame }}>{children}</Context.Provider>;
}

export function SyncButton({ appId, compact }: { appId?: number; compact?: boolean }) {
  const { running: all, done, total, mode, start, startGame } = useSync();
  const [one, setOne] = useState(false);
  if (mode === "demo") return null;
  const running = appId ? one : all;
  const label = appId ? (one ? "Atualizando" : "Atualizar conquistas") : all ? (total ? `Buscando ${done} de ${total}` : "Atualizando") : "Atualizar";
  const run = async () => {
    if (!appId) return start();
    setOne(true);
    await startGame(appId);
    setOne(false);
  };
  return (
    <Button onClick={run} disabled={running} size={compact ? "icon" : "md"} aria-label={compact ? label : undefined} title={label}>
      <RefreshCw className={running ? "animate-spin" : undefined} />
      {!compact && <span className="nums">{label}</span>}
    </Button>
  );
}

/** Abriu um jogo que ainda não foi conferido: ele passa na frente da fila, sem a pessoa pedir. */
export function ReadNow({ appId, children }: { appId: number; children?: React.ReactNode }) {
  const router = useRouter();
  const { mode } = useSync();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (mode === "demo") return;
    let here = true;
    post(`/api/sync/achievements?jogo=${appId}`)
      .then((r) => {
        if (!here) return;
        if (r.status === "busy" || r.failed) setFailed(true);
        router.refresh();
      })
      .catch(() => here && setFailed(true));
    return () => {
      here = false;
    };
  }, [appId, mode, router]);
  if (!children) return null;
  return failed ? (
    children
  ) : (
    <div role="status" className="grid gap-3">
      <p className="text-ink-2">Buscando as conquistas</p>
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}
