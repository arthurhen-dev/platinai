import { notFound } from "next/navigation";
import { AchievementDetail } from "@/components/achievement-detail";
import { requireRepo } from "@/lib/session";

export default async function OverlayAchievement({ params }: PageProps<"/overlay/[appId]/[conquista]">) {
  const { appId, conquista } = await params;
  if (!/^\d{1,10}$/.test(appId)) notFound();
  return <AchievementDetail repo={await requireRepo()} appId={Number(appId)} apiName={decodeURIComponent(conquista)} base="/overlay" dense />;
}
