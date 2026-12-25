import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Notice } from "@/components/notice";
import { LeaveButton } from "@/components/settings";
import { Button } from "@/components/ui/button";
import { localMode } from "@/lib/env";
import { getRepo, linked } from "@/lib/session";

export const metadata: Metadata = { title: "Conectar a Steam" };

export default async function ConnectPage({ searchParams }: PageProps<"/conectar">) {
  const repo = await getRepo();
  const local = localMode() !== null;
  if (!repo) redirect(local ? "/" : "/entrar");
  if (await linked(repo)) redirect("/painel");
  return (
    <>
      <h1 className="display text-3xl">{local ? "Conecte sua Steam" : "Agora conecte sua Steam"}</h1>
      <p className="mb-6 mt-2 text-ink-2">Seus jogos, horas e conquistas são carregados da Steam.</p>
      <Notice query={await searchParams} />
      <Button asChild variant="primary" size="lg" className="w-full">
        <a href="/api/auth/steam">Conectar minha Steam</a>
      </Button>
      <ul className="mt-6 grid gap-3 text-sm text-ink-2">
        <li>O login é feito no site da Steam. O Platin.ai não tem acesso à sua senha.</li>
        <li>O Platin.ai apenas lê seus dados. Nada é alterado na Steam.</li>
        {local && <li>Os dados ficam salvos somente neste PC.</li>}
        <li>
          “Detalhes dos jogos” precisa estar público na Steam.{" "}
          <a className="text-ink underline decoration-edge underline-offset-4" href="https://steamcommunity.com/my/edit/settings" target="_blank" rel="noreferrer">
            Abrir privacidade da Steam
          </a>
        </li>
      </ul>
      {!local && (
        <div className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-5 text-sm text-ink-2">
          <span className="min-w-0 truncate">{(await repo.profile()).email}</span>
          <LeaveButton demo={false} />
        </div>
      )}
    </>
  );
}
