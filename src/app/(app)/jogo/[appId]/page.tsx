import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AchievementList } from "@/components/achievement-list";
import { GameCover } from "@/components/art";
import { Backdrop } from "@/components/backdrop";
import { ReplayCelebration } from "@/components/celebration";
import { CineHeader } from "@/components/cine/game";
import { DeskColumns, DeskGameHeader, DeskGameStats } from "@/components/desk/game";
import { GameRoteiro } from "@/components/game-roteiro";
import { GameTabs, parseTab } from "@/components/game-tabs";
import { GameTags } from "@/components/game-tags";
import { GameTimes } from "@/components/game-times";
import { NextUp } from "@/components/next-up";
import { Empty } from "@/components/page";
import { PlayButton } from "@/components/play-button";
import { ProgressBar } from "@/components/progress-bar";
import { ReadNow, SyncButton } from "@/components/sync";
import { JourneyToggle } from "@/components/toggles";
import { TranslateNow } from "@/components/translate-now";
import { Button } from "@/components/ui/button";
import { dateTime, hours } from "@/lib/format";
import { gameState, percent } from "@/lib/progress";
import { nextSteps } from "@/lib/roadmap";
import { requireRepo } from "@/lib/session";
import { readSkin } from "@/lib/skin";
import { cn } from "@/lib/utils";
import { inWindow } from "@/lib/window";

async function load(params: Promise<{ appId: string }>) {
  const { appId } = await params;
  if (!/^\d{1,10}$/.test(appId)) notFound();
  const repo = await requireRepo();
  const game = await repo.game(Number(appId));
  if (!game) notFound();
  return { repo, game };
}

export async function generateMetadata({ params }: PageProps<"/jogo/[appId]">): Promise<Metadata> {
  return { title: (await load(params)).game.name };
}

export default async function GamePage({ params, searchParams }: PageProps<"/jogo/[appId]">) {
  const { repo, game } = await load(params);
  const asked = (await searchParams).aba;
  const state = gameState(game);
  const [achievements, journey, window, guide, skin] = await Promise.all([repo.achievements(game.appId), repo.journey(), inWindow(), repo.platinumGuide(game.appId), readSkin()]);
  const next = nextSteps(achievements, 1, game.activeApiName, guide)[0];
  // Todo jogo tem roteiro. Platinado, abre nas conquistas.
  const tab = parseTab(asked) ?? (state === "completed" ? "conquistas" : "roteiro");
  const done = state === "completed";

  const actions = (
    <>
      {window && <PlayButton appId={game.appId} name={game.name} />}
      {!done && state !== "unavailable" && <JourneyToggle second={window} appId={game.appId} journey={journey} />}
      {done && <ReplayCelebration game={game} />}
      {state !== "unavailable" && <SyncButton appId={game.appId} />}
    </>
  );
  const times = (
    <GameTimes name={game.name} estHours={done ? null : guide?.estHours}>
      {game.playtimeMinutes > 0 && <span>{hours(game.playtimeMinutes)} jogadas</span>}
    </GameTimes>
  );
  const content =
    state === "unavailable" ? (
      <Empty title="Jogo sem conquistas na Steam">
        {game.name} permanece na biblioteca, mas não pode ser platinado.
      </Empty>
    ) : achievements.length === 0 && game.achStatus !== "private" && game.achStatus !== "error" ? (
      <ReadNow appId={game.appId}>
        <Empty title="Conquistas não carregadas" action={<SyncButton appId={game.appId} />}>
          A Steam não respondeu. Tente novamente em instantes.
        </Empty>
      </ReadNow>
    ) : achievements.length === 0 ? (
      <Empty
        title={game.achStatus === "private" ? "Perfil da Steam privado" : "Conquistas não carregadas"}
        action={
          <>
            <SyncButton appId={game.appId} />
            {game.achStatus === "private" && (
              <Button asChild>
                <a href="https://steamcommunity.com/my/edit/settings" target="_blank" rel="noreferrer">
                  Abrir privacidade da Steam
                </a>
              </Button>
            )}
          </>
        }
      >
        {game.achStatus === "private" ? "Defina “Meu perfil” e “Detalhes dos jogos” como públicos na Steam e atualize." : "A Steam não respondeu. Atualize para tentar novamente."}
      </Empty>
    ) : (
      <>
        {game.provisional && <ReadNow appId={game.appId} />}
        {achievements.some((a) => a.untranslated) && <TranslateNow appId={game.appId} />}
        {(game.achStatus === "error" || game.achStatus === "private") && (
          <p className="mb-6 border-l-2 border-rose pl-3 text-sm text-ink-2">
            Não foi possível atualizar. Exibindo o último progresso salvo.
          </p>
        )}
        <GameTabs base={`/jogo/${game.appId}`} tab={tab} />
        {tab === "conquistas" && <AchievementList achievements={achievements} gameName={game.name} active={game.activeApiName} />}
        {tab === "roteiro" && <GameRoteiro repo={repo} game={game} achievements={achievements} base="/jogo" />}
      </>
    );

  // Vapor: sem imagem de fundo, com o conteúdo em painéis.
  if (skin === "vapor") {
    const stats = achievements.length > 0 && <DeskGameStats game={game} achievements={achievements} />;
    return (
      <>
        <DeskGameHeader game={game} info={<>{times}{done && game.completedAt && <p className="nums text-done">Platinado em {dateTime(game.completedAt)}</p>}</>} tags={<GameTags tags={game.tags.slice(0, 6)} className="mt-3" />} actions={actions} />
        {achievements.length > 0 ? (
          <DeskColumns first={next && <NextUp a={next} active={game.activeApiName === next.apiName} />} last={stats}>
            {content}
          </DeskColumns>
        ) : (
          <div className="mt-4">{content}</div>
        )}
      </>
    );
  }

  if (skin === "estacao") {
    return (
      <>
        <CineHeader
          game={game}
          info={times}
          tags={<GameTags tags={game.tags.slice(0, 5)} className="mt-4" />}
          actions={actions}
          note={done && game.completedAt && <p className="nums text-done">Platinado em {dateTime(game.completedAt)}</p>}
          side={next && <NextUp a={next} active={game.activeApiName === next.apiName} />}
        />
        {achievements.length > 0 ? <div className="cine-painel cine-conteudo">{content}</div> : content}
      </>
    );
  }

  return (
    <>
      <Backdrop game={game} />
      <div>
        <div className="flex flex-col gap-6 pb-10 pt-[clamp(7rem,100dvh-37rem,34dvh)] sm:flex-row sm:items-end sm:gap-8 lg:pt-(--art-head)">
          <span className={cn("hidden w-40 shrink-0 rounded-md p-1 sm:block", done && "metal")}>
            <GameCover game={game} large />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="brutal text-3xl text-title sm:text-6xl">{game.name}</h1>
            {/* A próxima conquista fica à direita do progresso na tela grande e logo embaixo dele no celular. */}
            <div className={cn("max-lg:flex max-lg:flex-col", next && "lg:grid lg:grid-cols-[minmax(0,36rem)_minmax(0,28rem)] lg:items-end lg:gap-x-10")}>
              <div className="min-w-0 max-lg:contents">
                {times}
                {game.total > 0 && (
                  <div className="mt-6 lg:max-w-xl">
                    <div className="nums mb-2 flex items-baseline justify-between gap-4">
                      <span className="display text-3xl">{percent(game.unlocked, game.total)}%</span>
                      <span className="text-right text-sm text-ink-2">
                        {game.unlocked} de {game.total}
                      </span>
                    </div>
                    <ProgressBar unlocked={game.unlocked} total={game.total} label="Progresso nas conquistas" className="h-1.5" />
                  </div>
                )}
                <GameTags tags={game.tags.slice(0, 4)} className={cn("max-lg:order-2", next ? "mt-4 max-lg:mt-6" : "mt-4")} />
                <div className="mt-6 flex flex-wrap gap-3 max-lg:order-2">
                  {actions}
                </div>
                {done && game.completedAt && <p className="mt-3 text-sm text-done-2 max-lg:order-2">Platinado em {dateTime(game.completedAt)}</p>}
              </div>
              {next && <NextUp a={next} active={game.activeApiName === next.apiName} className="mt-6 max-lg:order-1 lg:mt-0" />}
            </div>
          </div>
        </div>
      </div>

      {content}
    </>
  );
}
