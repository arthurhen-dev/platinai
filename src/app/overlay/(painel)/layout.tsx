import { redirect } from "next/navigation";
import { OverlayShell } from "@/components/overlay-shell";
import { SyncProvider } from "@/components/sync";
import { getRepo, linked } from "@/lib/session";

export default async function OverlayPanelLayout({ children }: { children: React.ReactNode }) {
  const repo = await getRepo();
  if (!repo || !(await linked(repo))) redirect("/overlay/entrar");
  const profile = await repo.profile();
  // Quem começa pelo overlay também recebe a primeira leitura.
  const auto = repo.mode === "steam" && profile.libraryPublic !== false && (!profile.librarySyncedAt || !profile.achievementsSyncedAt);
  return (
    <SyncProvider mode={repo.mode} auto={auto}>
      <OverlayShell demo={repo.mode === "demo"}>{children}</OverlayShell>
    </SyncProvider>
  );
}
