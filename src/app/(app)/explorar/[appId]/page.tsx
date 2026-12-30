import type { Metadata } from "next";
import { ShoppingCart } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { AchievementList } from "@/components/achievement-list";
import { GameCover } from "@/components/art";
import { Backdrop } from "@/components/backdrop";
import { CineHeader } from "@/components/cine/game";
import { Crumb } from "@/components/desk/crumb";
import { DeskGameHeader } from "@/components/desk/game";
import { GameRoteiro } from "@/components/game-roteiro";
import { GameTabs } from "@/components/game-tabs";
import { GameTags } from "@/components/game-tags";
import { GameTimes } from "@/components/game-times";
import { Empty } from "@/components/page";
import { TranslateNow } from "@/components/translate-now";
import { Button } from "@/components/ui/button";
import { CATALOG_NAMES } from "@/lib/catalog";
import { openCatalogGame } from "@/lib/catalog-game";
import { localMode } from "@/lib/env";
import { plural } from "@/lib/format";
import { allow } from "@/lib/limits";
import { gameHref, storeHref } from "@/lib/links";
import { roteiroGuide } from "@/lib/roteiros";
import { requireRepo } from "@/lib/session";
import { readSkin } from "@/lib/skin";
import { getOffer, SteamError } from "@/lib/steam/api";

const load = cache(async (value: string) => {
  if (!/^[1-9]\d{0,9}$/.test(value)) notFound();
  const appId = Number(value);
  const repo = await requireRepo();
  if (await repo.game(appId)) redirect(gameHref(appId));
  if (repo.mode === "demo") return { repo, appId, opened: "demo" as const };
  const { id } = await repo.profile();
  try {
    // O limite protege um servidor dividido por muita gente. No programa de PC, a conexão é só da própria pessoa.
    const opened = await openCatalogGame(appId, async () => localMode() !== null || (await allow("explorar", id, 30, 600)));
    if (!opened) notFound();
    return { repo, appId, opened };
  } catch (error) {
    if (error instanceof SteamError) return { repo, appId, opened: "steam" as const };
    throw error;
  }
});

export async function generateMetadata({ params }: PageProps<"/explorar/[appId]">): Promise<Metadata> {
  const { opened, appId } = await load((await params).appId);
  return { title: typeof opened === "string" ? (CATALOG_NAMES.get(appId) ?? "Jogo") : opened.game.name };
}

const WHY = {
  demo: "Conquistas indisponíveis na demonstração.",
  steam: "A Steam não respondeu. Tente novamente em instantes.",
  limit: "Muitos jogos abertos em pouco tempo. Aguarde alguns minutos.",
};

export default async function CatalogGamePage({ params, searchParams }: PageProps<"/explorar/[appId]">) {
  const { repo, appId, opened } = await load((await params).appId);
  const offer = repo.mode === "steam" ? await getOffer(appId).catch(() => null) : null;
  const store = (
    <div className="flex flex-wrap items-center gap-3">
      <Button asChild variant="primary" size="lg">
        <a href={storeHref(appId)} target="_blank" rel="noreferrer">
          <ShoppingCart aria-hidden="true" /> {offer?.free ? "Baixar grátis na Steam" : offer?.price ? `Comprar na Steam por ${offer.price}` : "Comprar na Steam"}
        </a>
      </Button>
      {offer && offer.discount > 0 && <span className="nums text-sm font-medium">{offer.discount}% de desconto</span>}
    </div>
  );
  if (typeof opened === "string") {
    return (
      <>
        <h1 className="display mb-6 text-[1.75rem]">{CATALOG_NAMES.get(appId) ?? "Jogo"}</h1>
        <Empty title="Não foi possível carregar as conquistas" action={store}>
          {WHY[opened]}
        </Empty>
      </>
    );
  }
  const { game, achievements } = opened;
  const asked = (await searchParams).aba;
  const guide = asked !== "conquistas";
  const times = (
    <GameTimes name={game.name} estHours={roteiroGuide(appId)?.estHours}>
      <span>{achievements.length ? plural(achievements.length, "conquista", "conquistas") : "Sem conquistas na Steam"}</span>
    </GameTimes>
  );
  const content =
    achievements.length === 0 ? (
      <Empty title="Jogo sem conquistas na Steam">Não é possível platinar este jogo.</Empty>
    ) : (
      <>
        {achievements.some((a) => a.untranslated) && <TranslateNow appId={appId} />}
        <GameTabs base={`/explorar/${appId}`} tab={guide ? "roteiro" : "conquistas"} />
        {guide ? (
          <GameRoteiro repo={repo} game={game} achievements={achievements} base={null} />
        ) : (
          <AchievementList achievements={achievements} gameName={game.name} base={null} />
        )}
      </>
    );
  const skin = await readSkin();
  if (skin === "estacao") {
    return (
      <>
        <CineHeader game={game} mine={false} info={times} tags={<GameTags tags={game.tags.slice(0, 5)} link={false} className="mt-4" />} actions={store} />
        {achievements.length > 0 ? <div className="cine-painel cine-conteudo">{content}</div> : content}
      </>
    );
  }
  if (skin === "vapor") {
    return (
      <>
        <Crumb name={game.name} />
        <DeskGameHeader game={game} mine={false} info={times} tags={<GameTags tags={game.tags.slice(0, 6)} link={false} className="mt-3" />} actions={store} />
        {achievements.length > 0 ? <div className="desk-panel mt-4 px-4 pb-4">{content}</div> : <div className="mt-4">{content}</div>}
      </>
    );
  }
  return (
    <>
      <Backdrop game={game} />
      <div>
        <div className="flex flex-col gap-6 pb-8 pt-[clamp(7rem,100dvh-37rem,34dvh)] sm:flex-row sm:items-end lg:pt-(--art-head)">
          <span className="hidden w-40 shrink-0 p-1 sm:block">
            <GameCover game={game} large />
          </span>
          <div className="min-w-0 flex-1">
          <h1 className="brutal text-3xl text-title sm:text-6xl">{game.name}</h1>
          {times}
          <GameTags tags={game.tags.slice(0, 4)} link={false} className="mt-4" />
          <div className="mt-6">{store}</div>
          </div>
        </div>
      </div>
      {content}
    </>
  );
}
