import { redirect } from "next/navigation";
import { OverlayShell } from "@/components/overlay-shell";
import { SyncProvider } from "@/components/sync";
import { localMode } from "@/lib/env";
import { getRepo, linked } from "@/lib/session";
import { unfinished } from "@/lib/progress";

export default async function OverlayPanelLayout({ children }: { children: React.ReactNode }) {
  const repo = await getRepo();
  if (!repo || !(await linked(repo))) redirect("/overlay/entrar");
  const profile = await repo.profile();
  // Quem começa pelo overlay também recebe a primeira leitura.
  const auto = repo.mode === "steam" && profile.libraryPublic !== false && (!profile.librarySyncedAt || !profile.achievementsSyncedAt || (localMode() !== null && unfinished(profile)));
  return (
    <SyncProvider mode={repo.mode} auto={auto}>
      <OverlayShell demo={repo.mode === "demo"}>{children}</OverlayShell>
    </SyncProvider>
  );
}
