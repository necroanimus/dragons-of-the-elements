import { notFound, redirect } from "next/navigation";
import { CampaignStyleEditor } from "@/components/CampaignStyleForm";
import { PlayClient } from "@/components/PlayClient";
import { FANFICTION_NOTICE } from "@/lib/campaign-style";
import { UnlimitedBadge } from "@/components/UnlimitedBadge";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";
import { eyebrowFor } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { sceneChoices, presentMessage, voiceStatus } from "@/lib/play-service";
import { parseCharacterState } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaign = await prisma.campaign.findUnique({ where: { id }, select: { title: true } });
  return { title: campaign?.title ?? "Chronicle" };
}

export default async function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const campaign = await prisma.campaign.findFirst({
    where: { id, ownerId: user.id, kind: "play" },
    include: { source: { select: { slug: true, visibility: true } } },
  });
  if (!campaign) notFound();
  const state = parseCharacterState(campaign.characterState);
  const choices = await sceneChoices(campaign.id, state);
  const [messages, character] = await Promise.all([
    prisma.message.findMany({ where: { campaignId: id }, orderBy: { createdAt: "asc" } }),
    prisma.character.findUnique({ where: { userId_campaignId: { userId: user.id, campaignId: id } } }),
  ]);

  return (
    <Shell user={user} wide>
      {campaign.campaignType === "unlimited" ? (
        <p className="notice">
          <UnlimitedBadge campaignType={campaign.campaignType} universe={campaign.universe} /> {FANFICTION_NOTICE}
        </p>
      ) : null}
      <PlayClient
        campaignId={campaign.id}
        title={campaign.title}
        eyebrow={eyebrowFor(campaign.source?.slug ?? null, campaign.source?.visibility ?? "private")}
        voice={voiceStatus()}
        initialMessages={messages.map(presentMessage)}
        initialSummary={campaign.summary}
        initialState={state}
        initialChoices={choices}
        visibility={campaign.visibility}
        character={
          character
            ? {
                name: character.name,
                focus: character.focus,
                hp: character.hp,
                maxHp: character.maxHp,
                level: character.level,
              }
            : null
        }
      />
      <CampaignStyleEditor
        campaignId={campaign.id}
        initial={{
          campaignType: campaign.campaignType === "unlimited" ? "unlimited" : "dote",
          universe: campaign.universe,
          rulesStyle: campaign.rulesStyle === "narrative" || campaign.rulesStyle === "custom" ? campaign.rulesStyle : "dnd",
          rulesCustom: campaign.rulesCustom,
        }}
      />
    </Shell>
  );
}
