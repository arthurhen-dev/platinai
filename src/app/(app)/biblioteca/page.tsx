import type { Metadata } from "next";
import { Library } from "@/components/library";
import { Empty, PageHeader } from "@/components/page";
import { PrivacyNotice } from "@/components/privacy-notice";
import { SyncButton } from "@/components/sync";
import { requireRepo } from "@/lib/session";

export const metadata: Metadata = { title: "Biblioteca" };

export default async function LibraryPage() {
  const repo = await requireRepo();
  const [games, prefs, profile] = await Promise.all([repo.games(), repo.preferences(), repo.profile()]);
  return (
    <>
      <PageHeader title="Biblioteca" />
      {profile.libraryPublic === false && <PrivacyNotice className="mb-10" />}
      {games.length ? (
        <Library games={games} view={prefs.libraryView} sort={prefs.librarySort} />
      ) : (
        <Empty title="Nenhum jogo por aqui" action={<SyncButton />}>
          Toque em Atualizar para buscar seus jogos na Steam.
        </Empty>
      )}
    </>
  );
}
