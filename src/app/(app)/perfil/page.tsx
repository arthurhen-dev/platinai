import type { Metadata } from "next";
import Link from "next/link";
import { WideCover } from "@/components/art";
import { Avatar } from "@/components/avatar";
import { Beta } from "@/components/beta";
import { CineGrid } from "@/components/cine/cards";
import { DeskGrid } from "@/components/desk/cards";
import { GameCard } from "@/components/game-card";
import { Empty, Figures, PageHeader, Section } from "@/components/page";
import { PrivacyNotice } from "@/components/privacy-notice";
import { EmptyLibrary } from "@/components/sync";
import { Button } from "@/components/ui/button";
import { hours, num } from "@/lib/format";
import { gameState, overview, sortGames } from "@/lib/progress";
import { requireRepo } from "@/lib/session";
import { readSkin } from "@/lib/skin";
import type { Game } from "@/lib/types";

export const metadata: Metadata = { title: "Perfil" };
const PAGE = 60;
/** Platinas à vista. As demais ficam na aba Platinas. */
const SHOWN = 12;

export default async function ProfilePage({ searchParams }: PageProps<"/perfil">) {
  const repo = await requireRepo();
  const limit = Math.min(20_000, Math.max(PAGE, Math.trunc(Number((await searchParams).ate)) || 0));
  const [profile, games, skin] = await Promise.all([repo.profile(), repo.games(), readSkin()]);
  const o = overview(games);
  const done = games.filter((g) => gameState(g) === "completed").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const library = sortGames(games, "playtime");
  const favorite = library.find((g) => g.playtimeMinutes > 0);
  const desk = skin === "vapor";
  const all = "text-sm text-ink-2 underline-offset-4 hover:text-ink hover:underline";

  const grid = (list: Game[]) =>
    desk ? (
      <DeskGrid games={list} />
    ) : skin === "estacao" ? (
      <CineGrid games={list} />
    ) : (
      <ul className="capas max-[430px]:[--n:2]">
        {list.map((g) => (
          <li key={g.appId} className="cartao">
            <GameCard game={g} />
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <PageHeader title="Perfil" badge={<Beta />} />
      <section aria-label="Resumo" className="group-box relative isolate overflow-hidden">
        {/* O jogo mais jogado, atrás do nome. O Vapor não usa imagem de fundo. */}
        {favorite && !desk && (
          <span aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 w-1/2 mask-l-from-30% mask-l-to-100% max-md:hidden">
            <WideCover game={favorite} scenic eager className="size-full aspect-auto bg-transparent" />
          </span>
        )}
        <div className="flex items-center gap-5 p-5 sm:gap-6 sm:p-8">
          <Avatar name={profile.name} url={profile.avatarUrl} className="size-20 shrink-0 text-2xl ring-2 ring-edge sm:size-28" />
          <div className="min-w-0">
            <h2 className="display truncate text-2xl">{profile.name}</h2>
            {favorite && (
              <p className="nums mt-1 truncate text-sm text-ink-2">
                Mais jogado: {favorite.name}, {hours(favorite.playtimeMinutes)}
              </p>
            )}
          </div>
        </div>
      </section>

      {profile.libraryPublic === false && <PrivacyNotice className="mt-8" />}
      {games.length === 0 ? (
        profile.libraryPublic !== false && (
          <div className="mt-8">
            <EmptyLibrary />
          </div>
        )
      ) : (
        <>
          <div className="mt-8">
            <Figures
              items={[
                { label: "Jogos", value: num(o.games) },
                { label: "Platinados", value: num(o.count.completed), complete: true },
                { label: "Conquistas", value: num(o.unlocked) },
                ...(o.minutes > 0 ? [{ label: "Horas jogadas", value: hours(o.minutes) }] : []),
              ]}
            />
          </div>

          <Section
            title="Platinados"
            action={
              done.length > SHOWN && (
                <Link href="/concluidos" className={all}>
                  Ver todos ({done.length})
                </Link>
              )
            }
          >
            {done.length ? grid(done.slice(0, SHOWN)) : <Empty title="Nenhuma platina ainda">Os jogos com todas as conquistas aparecem aqui.</Empty>}
          </Section>

          <Section
            title="Biblioteca"
            action={
              <Link href="/biblioteca" className={all}>
                Abrir biblioteca
              </Link>
            }
          >
            {grid(library.slice(0, limit))}
            {library.length > limit && (
              <div className="mt-12 text-center">
                <Button asChild>
                  <Link href={`/perfil?ate=${limit + PAGE}`} scroll={false}>
                    Mostrar mais {Math.min(PAGE, library.length - limit)}
                  </Link>
                </Button>
              </div>
            )}
          </Section>
        </>
      )}
    </>
  );
}
