import Link from "next/link";
import { redirect } from "next/navigation";
import { AchievementIcon } from "@/components/art";
import { DemoButton } from "@/components/enter";
import { PlatinumGuideView } from "@/components/guides";
import { Logo } from "@/components/logo";
import { Notice } from "@/components/notice";
import { Ring } from "@/components/progress-bar";
import { Button } from "@/components/ui/button";
import { demoAllowed, env, localMode, missingConfig } from "@/lib/env";
import { DemoRepo } from "@/lib/repo/demo";
import { getRepo } from "@/lib/session";

export const dynamic = "force-dynamic";

const PARTS = [
  { title: "No PC, por cima do jogo", body: "Um atalho do teclado abre o guia do que você está jogando. Quando sai uma conquista, o aviso do Platin.aí aparece logo depois do aviso da Steam." },
  { title: "No celular, no seu bolso", body: "Cada conquista vira uma notificação, mesmo com o app fechado. Os passos que você marca em um aparelho aparecem marcados no outro." },
  { title: "Funciona com qualquer jogo", body: "Se o jogo tem conquistas na Steam, ele funciona aqui. Todo guia mostra as fontes, e o que é estimativa aparece como estimativa." },
];

/** Cenário original que faz o papel do jogo por trás do painel. */
function Scene() {
  return (
    <svg viewBox="0 0 1150 544" preserveAspectRatio="xMinYMid slice" className="absolute inset-0 size-full bg-[#162a3f]" aria-hidden="true">
      <circle cx="520" cy="150" r="58" fill="#e8dcc0" />
      <path d="M0 300 140 190l90 70 150-130 170 150 120-80 180 130 300-60v274H0Z" fill="#22405f" />
      <path d="M0 380 110 300l120 60 190-120 160 130 140-60 430 90v144H0Z" fill="#335f88" />
      <path d="M0 470c160-70 300-40 420-60s260-40 420 10 240 30 310 20v104H0Z" fill="#1a3350" />
      <path d="M250 544c40-50 190-50 170-92s-130-30-90-74" stroke="#e8dcc0" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M96 470v-52m-14 16 14-34 14 34ZM156 462v-44m-12 14 12-30 12 30Z" stroke="#0f2236" strokeWidth="6" fill="#0f2236" />
    </svg>
  );
}

export default async function Home({ searchParams }: PageProps<"/">) {
  if (await getRepo()) redirect("/painel");
  if (localMode()) {
    return (
      <main className="grid min-h-svh place-items-center p-6 text-center">
        <div>
          <Logo />
          <h1 className="display mt-8 text-2xl">Abra pelo programa</h1>
          <p className="mt-2 max-w-[40ch] text-ink-2">Os seus dados só aparecem no Platin.aí deste PC e nos celulares que você ligou a ele.</p>
        </div>
      </main>
    );
  }
  const missing = missingConfig();
  const ready = missing.length === 0;
  const demo = new DemoRepo("landing");
  const [guide, achievements] = await Promise.all([demo.platinumGuide(900001), demo.achievements(900001)]);
  const sample = { ...guide!, stages: guide!.stages.slice(0, 2) };
  const waiting = achievements.filter((a) => !a.unlocked).slice(0, 6);

  return (
    <main className="mx-auto max-w-[76rem] px-5 pb-20 pt-[calc(1.5rem+env(safe-area-inset-top))] sm:px-8">
      <div className="flex items-center justify-between gap-4">
        <Logo />
        {ready && (
          <Button asChild variant="quiet">
            <Link href="/entrar">Entrar</Link>
          </Button>
        )}
      </div>
      <div className="mt-14 grid items-end gap-8 lg:mt-20 lg:grid-cols-[1.25fr_1fr]">
        <h1 className="display text-[2.75rem] leading-[1.02] sm:text-6xl lg:text-[4.75rem]">
          Não apenas jogue. Conclua.
        </h1>
        <div>
          <p className="max-w-[46ch] text-lg text-ink-2">Conecte sua Steam, veja o que falta em cada jogo e siga o guia até 100%, no celular ou por cima do jogo.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {ready ? (
              <>
                <Button asChild variant="primary" size="lg">
                  <Link href="/criar-conta">Criar conta</Link>
                </Button>
                <Button asChild size="lg">
                  <Link href="/entrar">Já tenho conta</Link>
                </Button>
              </>
            ) : (
              demoAllowed() && <DemoButton />
            )}
          </div>
        </div>
      </div>
      <Notice query={await searchParams} className="mt-8" />
      {!ready && (
        <p className="mt-8 rounded-md border border-line px-4 py-3 text-sm text-ink-2">
          Este servidor ainda não está ligado à Steam, então não dá para criar conta.
          {process.env.NODE_ENV !== "production" && <> Falta definir: {missing.join(", ")}.</>}
        </p>
      )}

      <figure className="mt-14">
        <div className="dark-tokens relative h-[30rem] overflow-hidden rounded-lg text-ink sm:h-[38rem]" aria-hidden="true" inert>
          <Scene />
          <div className="absolute inset-0 hidden bg-black/45 sm:block" />
          <div className="absolute inset-x-[6%] bottom-0 top-[13%] hidden overflow-hidden rounded-t-lg border border-b-0 border-edge glow sm:flex">
            <div className="hidden w-64 shrink-0 border-r border-line p-3 lg:block">
              <p className="mb-2 px-1 font-medium">7 conquistas faltam</p>
              {waiting.map((a, i) => (
                <div key={a.apiName} className={`flex items-center gap-3 rounded-md px-2 py-2 ${i === 0 ? "bg-cta text-on-cta" : ""}`}>
                  <AchievementIcon achievement={a} className="size-9" />
                  <span className="min-w-0 truncate text-sm font-medium">{a.name}</span>
                </div>
              ))}
            </div>
            <div className="min-w-0 flex-1 p-5">
              <div className="mb-5 flex items-center gap-3">
                <Ring unlocked={9} total={16} />
                <div>
                  <p className="display text-lg">O Último Cartógrafo</p>
                  <p className="text-sm text-ink-2">9 de 16 conquistas</p>
                </div>
              </div>
              <PlatinumGuideView guide={sample} achievements={achievements.filter((a) => a.position < 12)} base={null} />
            </div>
          </div>
          <div className="absolute right-3 top-3 flex w-[min(23rem,calc(100%-1.5rem))] items-center gap-3.5 overflow-hidden rounded-lg border border-edge glow p-3">
            <AchievementIcon achievement={{ ...achievements[8], unlocked: true }} className="size-16 bg-blue" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-blue-ink">Conquista desbloqueada</p>
              <p className="truncate text-lg font-semibold">{achievements[8].name}</p>
              <p className="truncate text-sm text-ink-2">O Último Cartógrafo, 9 de 16</p>
            </div>
            <span className="absolute bottom-0 left-0 h-[3px] w-2/3 bg-blue" />
          </div>
          <div className="absolute inset-x-3 bottom-3 rounded-lg border border-edge glow p-4 sm:hidden">
            <p className="font-semibold">Carta para Inês</p>
            <p className="text-[0.8125rem] text-ink-2">Passo 2 de 5</p>
            <p className="mt-2 text-lg font-medium leading-snug">Fale com o faroleiro e escolha perguntar sobre Inês.</p>
          </div>
        </div>
        <figcaption className="mt-3 text-sm text-ink-2">O overlay por cima do jogo, com o aviso de uma conquista. Jogo e guia fictícios.</figcaption>
      </figure>

      <dl className="mt-16 grid gap-x-12 gap-y-8 md:grid-cols-3">
        {PARTS.map((p) => (
          <div key={p.title}>
            <dt className="display text-lg">{p.title}</dt>
            <dd className="mt-2 text-ink-2">{p.body}</dd>
          </div>
        ))}
      </dl>

      <footer className="mt-20 max-w-[80ch] border-t border-line pt-6 text-sm text-ink-2">
        O login da Steam acontece no site dela: o Platin.aí nunca vê sua senha e não desbloqueia conquistas por você. Projeto independente, sem vínculo com a Valve.
        {env().steamKey && " Dados fornecidos pela Steam."}{" "}
        <Link href="/privacidade" className="underline decoration-edge underline-offset-4 hover:text-ink">
          Política de privacidade
        </Link>
      </footer>
    </main>
  );
}
