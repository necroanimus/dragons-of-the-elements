import { notFound, redirect } from "next/navigation";
import { CharacterForm } from "@/components/CharacterForm";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { blankSheet, type SheetInput } from "@/lib/sheet";

export const metadata = { title: "Shape a soul" };

export default async function CharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const campaign = await prisma.campaign.findFirst({ where: { id, ownerId: user.id, kind: "play" } });
  if (!campaign) notFound();
  const existing = await prisma.character.findUnique({
    where: { userId_campaignId: { userId: user.id, campaignId: id } },
  });
  const initial: SheetInput = existing
    ? {
        name: existing.name,
        concept: existing.concept,
        focus: existing.focus,
        strength: existing.strength,
        dexterity: existing.dexterity,
        constitution: existing.constitution,
        faith: existing.faith,
        wisdom: existing.wisdom,
        incandescence: existing.incandescence,
        intelligence: existing.intelligence,
        soulMatrix: existing.soulMatrix,
        atherium: existing.atherium,
        level: existing.level,
        hp: existing.hp,
        maxHp: existing.maxHp,
        ac: existing.ac,
        notes: existing.notes,
      }
    : blankSheet();

  return (
    <Shell user={user}>
      <p className="fine" style={{ marginBottom: "0.8rem" }}>
        For {campaign.title}
      </p>
      <CharacterForm campaignId={campaign.id} initial={initial} />
    </Shell>
  );
}
