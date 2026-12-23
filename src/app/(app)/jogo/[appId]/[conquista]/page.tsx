import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AchievementDetail } from "@/components/achievement-detail";
import { requireRepo } from "@/lib/session";

export const metadata: Metadata = { title: "Conquista" };

export default async function AchievementPage({ params }: PageProps<"/jogo/[appId]/[conquista]">) {
  const { appId, conquista } = await params;
  if (!/^\d{1,10}$/.test(appId)) notFound();
  return <AchievementDetail repo={await requireRepo()} appId={Number(appId)} apiName={decodeURIComponent(conquista)} base="/jogo" />;
}
