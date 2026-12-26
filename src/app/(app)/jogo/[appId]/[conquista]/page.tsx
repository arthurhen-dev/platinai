import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AchievementDetail } from "@/components/achievement-detail";
import { Backdrop } from "@/components/backdrop";
import { requireRepo } from "@/lib/session";
import { readSkin } from "@/lib/skin";

export const metadata: Metadata = { title: "Conquista" };

export default async function AchievementPage({ params }: PageProps<"/jogo/[appId]/[conquista]">) {
  const { appId, conquista } = await params;
  if (!/^\d{1,10}$/.test(appId)) notFound();
  const repo = await requireRepo();
  // Estação: a imagem do jogo continua atrás, bem escura.
  const game = (await readSkin()) === "estacao" ? await repo.game(Number(appId)) : null;
  return (
    <>
      {game && <Backdrop game={game} />}
      <AchievementDetail repo={repo} appId={Number(appId)} apiName={decodeURIComponent(conquista)} base="/jogo" />
    </>
  );
}
