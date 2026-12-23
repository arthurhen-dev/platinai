import type { Metadata } from "next";
import { Library } from "@/components/library";
import { Empty, PageHeader } from "@/components/page";
import { PrivacyNotice } from "@/components/privacy-notice";
import { SyncButton } from "@/components/sync";
import { requireRepo } from "@/lib/session";

export const metadata: Metadata = { title: "Biblioteca" };

export default async function LibraryPage({ searchParams }: PageProps<"/biblioteca">) {
  const repo = await requireRepo();
  const [games, prefs, profile, query] = await Promise.all([repo.games(), repo.preferences(), repo.profile(), searchParams]);
  // Vindo do Início: os começados, do mais perto do 100% ao mais longe.
  const closest = query.ver === "quase-la";
  const tag = typeof query.tag === "string" ? query.tag : "";
  return (
    <>
      <PageHeader title="Biblioteca" />
      {profile.libraryPublic === false && <PrivacyNotice className="mb-8" />}
      {games.length ? (
        <Library key={`${closest}/${tag}`} tag={tag} games={games} view={prefs.libraryView} sort={closest ? "percent_desc" : prefs.librarySort} filter={closest ? "in_progress" : "all"} />
      ) : (
        <Empty title="Nenhum jogo por aqui" action={<SyncButton />}>
          Toque em Atualizar para buscar seus jogos na Steam.
        </Empty>
      )}
    </>
  );
}
