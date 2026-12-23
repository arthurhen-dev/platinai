import type { Metadata } from "next";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { AchievementList } from "@/components/achievement-list";
import { Backdrop } from "@/components/backdrop";
import { GameRoteiro } from "@/components/game-roteiro";
import { GameTags } from "@/components/game-tags";
import { Empty } from "@/components/page";
import { TranslateNow } from "@/components/translate-now";
import { Button } from "@/components/ui/button";
import { CATALOG_NAMES } from "@/lib/catalog";
import { openCatalogGame } from "@/lib/catalog-game";
import { plural } from "@/lib/format";
import { allow } from "@/lib/limits";
import { gameHref, storeHref } from "@/lib/links";
import { requireRepo } from "@/lib/session";
import { getOffer, SteamError } from "@/lib/steam/api";

const load = cache(async (value: string) => {
  if (!/^[1-9]\d{0,9}$/.test(value)) notFound();
  const appId = Number(value);
  const repo = await requireRepo();
  if (await repo.game(appId)) redirect(gameHref(appId));
  if (repo.mode === "demo") return { repo, appId, opened: "demo" as const };
  const { id } = await repo.profile();
  try {
    const opened = await openCatalogGame(appId, () => allow("explorar", id, 30, 600));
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
  demo: "A demonstração não está ligada à Steam, então não consegue ler as conquistas deste jogo.",
  steam: "A Steam não respondeu. Tente de novo em instantes.",
  limit: "Você abriu muitos jogos novos em pouco tempo. Espere alguns minutos.",
};

export default async function CatalogGamePage({ params, searchParams }: PageProps<"/explorar/[appId]">) {
  const { repo, appId, opened } = await load((await params).appId);
  const back = (
    <Link href="/explorar" className="-ml-3 inline-flex h-10 items-center gap-2 rounded-md bg-bg/70 px-3 text-sm hover:bg-bg">
      <ArrowLeft className="size-4" aria-hidden="true" /> Explorar jogos
    </Link>
  );
  const offer = repo.mode === "steam" ? await getOffer(appId).catch(() => null) : null;
  const store = (
    <div className="flex flex-wrap items-center gap-3">
      <Button asChild variant="primary" size="lg">
        <a href={storeHref(appId)} target="_blank" rel="noreferrer">
          <ShoppingCart aria-hidden="true" /> {offer?.free ? "Baixar grátis na Steam" : offer?.price ? `Comprar na Steam por ${offer.price}` : "Comprar na Steam"}
        </a>
      </Button>
      {offer && offer.discount > 0 && <span className="nums text-sm font-medium">{offer.discount}% de desconto agora</span>}
    </div>
  );
  if (typeof opened === "string") {
    return (
      <>
        {back}
        <h1 className="display mb-6 mt-3 text-[1.75rem]">{CATALOG_NAMES.get(appId) ?? "Jogo"}</h1>
        <Empty title="Não deu para abrir as conquistas" action={store}>
          {WHY[opened]}
        </Empty>
      </>
    );
  }
  const { game, achievements } = opened;
  const asked = (await searchParams).aba;
  const guide = asked !== "conquistas";
  return (
    <>
      <Backdrop game={game} />
      <div>
        <div className="pb-8">
          {back}
          <h1 className="brutal mt-[26dvh] text-[2.125rem] sm:text-6xl lg:mt-[34dvh]">{game.name}</h1>
          <p className="nums mt-2 text-ink-2">
            {achievements.length ? plural(achievements.length, "conquista", "conquistas") : "Sem conquistas na Steam"}
          </p>
          <GameTags tags={game.tags.slice(0, 4)} link={false} className="mt-4" />
          <div className="mt-5">{store}</div>
        </div>
      </div>
      {achievements.length === 0 ? (
        <Empty title="Este jogo não tem conquistas na Steam">Não há o que platinar aqui.</Empty>
      ) : (
        <>
          {achievements.some((a) => a.untranslated) && <TranslateNow appId={appId} />}
          <nav className="segmented mb-7" aria-label="Seções do jogo">
            {[
              { id: "roteiro", label: "Roteiro", on: guide },
              { id: "conquistas", label: "Conquistas", on: !guide },
            ].map((t) => (
              <Link
                key={t.id}
                href={`/explorar/${appId}?aba=${t.id}`}
                scroll={false}
                aria-current={t.on ? "page" : undefined}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          {guide ? (
            <GameRoteiro repo={repo} game={game} achievements={achievements} base={null} />
          ) : (
            <AchievementList achievements={achievements} gameName={game.name} base={null} />
          )}
        </>
      )}
    </>
  );
}
