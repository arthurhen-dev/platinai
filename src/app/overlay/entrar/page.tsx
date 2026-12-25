import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth-forms";
import { DemoButton, SteamButton } from "@/components/enter";
import { Logo } from "@/components/logo";
import { Notice } from "@/components/notice";
import { OverlayFrame, OverlayWindowButtons } from "@/components/overlay-shell";
import { demoAllowed, env, steamReady } from "@/lib/env";
import { getRepo, linked } from "@/lib/session";

export default async function OverlayEnter({ searchParams }: PageProps<"/overlay/entrar">) {
  const repo = await getRepo();
  if (repo && (await linked(repo))) redirect("/overlay");
  const ready = steamReady();
  return (
    <OverlayFrame small>
      <div className="flex h-14 shrink-0 items-center justify-between pl-6 pr-2">
        <Logo />
        <span className="flex">
          <OverlayWindowButtons />
        </span>
      </div>
      <main className="min-h-0 overflow-y-auto px-6 pb-7 pt-4">
        <Notice query={await searchParams} className="mb-6" />
        {!ready ? (
          <>
            <h1 className="display text-2xl">Este servidor ainda não foi configurado</h1>
            <p className="mb-6 mt-2 text-ink-2">Falta ligar o servidor à Steam. Depois disso, você entra aqui com sua conta.</p>
            {demoAllowed() && <DemoButton to="/overlay" />}
          </>
        ) : repo ? (
          <>
            <h1 className="display text-2xl">Falta conectar sua Steam</h1>
            <p className="mb-6 mt-2 text-ink-2">O login é no site da Steam. Sua senha nunca passa por aqui.</p>
            <SteamButton overlay>Conectar minha Steam</SteamButton>
          </>
        ) : (
          <>
            <h1 className="display mb-6 text-2xl">Entre com a sua conta</h1>
            <SignInForm overlay />
            <div className="mt-6 grid gap-4 border-t border-line pt-5 text-sm text-ink-2">
              <SteamButton overlay outline>
                Entrar com a Steam
              </SteamButton>
              <p>
                Ainda não tem conta?{" "}
                <a href={`${env().appUrl}/criar-conta`} target="_blank" rel="noreferrer" className="text-ink underline decoration-edge underline-offset-4">
                  Criar conta
                </a>
              </p>
            </div>
          </>
        )}
      </main>
    </OverlayFrame>
  );
}
