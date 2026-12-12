import { NextResponse } from "next/server";
import { normalizeCampaignStyle } from "@/lib/campaign-style";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { issueMessage, styleSchema } from "@/lib/validators";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const campaign = await prisma.campaign.findFirst({ where: { id, ownerId: user.id, kind: "play" } });
  if (!campaign) return NextResponse.json({ error: "That chronicle is not yours." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = styleSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: issueMessage(parsed.error) }, { status: 400 });
  const style = normalizeCampaignStyle(parsed.data);
  if (!style.ok) return NextResponse.json({ error: style.error }, { status: 400 });
  await prisma.campaign.update({ where: { id }, data: style.value });
  return NextResponse.json(style.value);
}
