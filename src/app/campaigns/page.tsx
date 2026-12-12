import { redirect } from "next/navigation";
import { CampaignBrowser, type OwnCard, type TaleCard } from "@/components/CampaignBrowser";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";
import { accentFor, eyebrowFor } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";

export const metadata = { title: "Campaigns" };

export default async function CampaignsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/campaigns");

  const [templateRows, plays, publicPlays] = await Promise.all([
    prisma.campaign.findMany({ where: { kind: "template", visibility: "official" } }),
    prisma.campaign.findMany({
      where: { kind: "play", ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      include: { source: { select: { title: true } } },
    }),
    prisma.campaign.findMany({
      where: { kind: "play", visibility: "public", ownerId: { not: user.id } },
      orderBy: { updatedAt: "desc" },
      take: 12,
    }),
  ]);

  const order = ["harrowgate", "throne-of-doom", "abrahams-palace"];
  const templates = [...templateRows].sort(
    (a, b) => order.indexOf(a.slug ?? "zzz") - order.indexOf(b.slug ?? "zzz"),
  );
  const official: TaleCard[] = templates.map((template) => ({
    id: template.id,
    title: template.title,
    premise: template.premise,
    tone: template.tone,
    setting: template.setting,
    eyebrow: eyebrowFor(template.slug, template.visibility),
    accent: accentFor(template.title, template.slug),
    continueId: plays.find((play) => play.sourceId === template.id)?.id ?? null,
    campaignType: template.campaignType,
    universe: template.universe,
    rulesStyle: template.rulesStyle,
    rulesCustom: template.rulesCustom,
  }));

  const openPremises: TaleCard[] = publicPlays.map((play) => ({
    id: play.id,
    title: play.title,
    premise: play.premise,
    tone: play.tone,
    setting: play.setting,
    eyebrow: "Open premise",
    accent: accentFor(play.title, play.slug),
    continueId: null,
    campaignType: play.campaignType,
    universe: play.universe,
    rulesStyle: play.rulesStyle,
    rulesCustom: play.rulesCustom,
  }));

  const mine: OwnCard[] = plays.map((play) => ({
    id: play.id,
    title: play.title,
    premise: play.premise,
    tone: play.tone,
    visibility: play.visibility,
    updatedAt: formatWhen(play.updatedAt.toISOString()),
    accent: accentFor(play.title, null),
    sourceTitle: play.source?.title ?? null,
    campaignType: play.campaignType,
    universe: play.universe,
    rulesStyle: play.rulesStyle,
    rulesCustom: play.rulesCustom,
  }));

  return (
    <Shell user={user}>
      <CampaignBrowser official={official} openPremises={openPremises} mine={mine} />
    </Shell>
  );
}
