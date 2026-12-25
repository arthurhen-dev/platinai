import type { Metadata } from "next";
import Link from "next/link";
import { JourneyBoard } from "@/components/journey-board";
import { Empty, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { buildRoadmap } from "@/lib/roadmap";
import { requireRepo } from "@/lib/session";

export const metadata: Metadata = { title: "Lista" };

export default async function JourneyPage() {
  const repo = await requireRepo();
  const [entries, games] = await Promise.all([repo.journey(), repo.games()]);
  const items = (
    await Promise.all(
      entries.map(async (entry) => {
        const game = games.find((g) => g.appId === entry.appId);
        if (!game) return [];
        const map = entry.archivedAt ? null : buildRoadmap(await repo.achievements(entry.appId), game.activeApiName, await repo.platinumGuide(entry.appId));
        const slim = (a: { apiName: string; name: string; iconUrl: string | null; iconGrayUrl: string | null }) => ({
          apiName: a.apiName,
          name: a.name,
          iconUrl: a.iconUrl,
          iconGrayUrl: a.iconGrayUrl,
          unlocked: false,
        });
        return [
          {
            entry,
            game,
            missable: map?.missable.map(slim) ?? [],
            unchecked: map?.unchecked.length ?? 0,
            next: map?.next.slice(0, 3).map(slim) ?? [],
            groups: map?.groups.map((g) => ({ category: g.category, done: g.done, total: g.total })) ?? [],
          },
        ];
      }),
    )
  ).flat();

  return (
    <>
      <PageHeader title="Lista" />
      {items.length ? (
        <JourneyBoard items={items} />
      ) : (
        <Empty
          title="Sua lista está vazia"
          action={
            <Button asChild variant="primary">
              <Link href="/biblioteca">Abrir Biblioteca</Link>
            </Button>
          }
        >
          Selecione “Quero platinar” em um jogo para adicioná-lo.
        </Empty>
      )}
    </>
  );
}
