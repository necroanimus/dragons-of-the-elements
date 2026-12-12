import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOwnedPlay } from "@/lib/play-service";
import { characterSchema, issueMessage } from "@/lib/validators";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const campaign = await getOwnedPlay(user.id, id);
  if (!campaign) return NextResponse.json({ error: "That chronicle is not yours." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = characterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: issueMessage(parsed.error) }, { status: 400 });
  }
  const data = parsed.data;
  const maxHp = Math.max(data.maxHp, data.hp || 1);
  const hp = Math.min(data.hp, maxHp);
  const existing = await prisma.character.findUnique({
    where: { userId_campaignId: { userId: user.id, campaignId: id } },
  });
  const saved = existing
    ? await prisma.character.update({
        where: { id: existing.id },
        data: { ...data, hp, maxHp, notes: data.notes ?? "" },
      })
    : await prisma.character.create({
        data: {
          userId: user.id,
          campaignId: id,
          ...data,
          hp,
          maxHp,
          notes: data.notes ?? "",
        },
      });

  if (!existing) {
    await prisma.message.create({
      data: {
        campaignId: id,
        role: "system",
        content: `${saved.name} steps into the chronicle: ${saved.concept}. Their focus is ${saved.focus}.`,
        meta: JSON.stringify({ providerId: "chronicle", providerLabel: "Chronicle" }),
      },
    });
    await prisma.feedEvent.create({
      data: {
        userId: user.id,
        campaignId: id,
        characterId: saved.id,
        kind: "character_created",
        title: saved.name,
        body: `${saved.concept} · ${saved.focus} · ${campaign.title}`.slice(0, 500),
      },
    });
  }

  return NextResponse.json({ character: { id: saved.id, name: saved.name } });
}
