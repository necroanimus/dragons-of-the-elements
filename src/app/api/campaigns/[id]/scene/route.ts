import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { claimSlot, generateScene } from "@/lib/scene-art";

export const runtime = "nodejs";
export const maxDuration = 120;

function parseMeta(raw: string): Record<string, unknown> {
  try {
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { messageId?: unknown } | null;
  const messageId = typeof body?.messageId === "string" ? body.messageId : "";
  if (!messageId) return NextResponse.json({ error: "Choose a reply to draw." }, { status: 400 });
  const campaign = await prisma.campaign.findFirst({ where: { id, ownerId: user.id, kind: "play" }, select: { id: true } });
  if (!campaign) return NextResponse.json({ error: "That chronicle is not yours." }, { status: 404 });
  const message = await prisma.message.findFirst({ where: { id: messageId, campaignId: id, role: "assistant" } });
  if (!message) return NextResponse.json({ error: "That reply was not found." }, { status: 404 });
  const existing = parseMeta(message.meta).scene;
  if (existing) return NextResponse.json({ scene: existing });

  const slot = claimSlot(user.id);
  if (!slot.ok) return NextResponse.json({ error: slot.error }, { status: 429 });
  try {
    const scene = await generateScene(message.id, message.content);
    const fresh = await prisma.message.findUnique({ where: { id: message.id }, select: { meta: true } });
    await prisma.message.update({
      where: { id: message.id },
      data: { meta: JSON.stringify({ ...parseMeta(fresh?.meta ?? message.meta), scene }) },
    });
    return NextResponse.json({ scene });
  } catch (error) {
    console.info(`[scene] failed (${error instanceof Error ? error.message.slice(0, 160) : "unknown"})`);
    return NextResponse.json({ error: "No picture could be made right now. Please try again in a minute." }, { status: 502 });
  } finally {
    slot.release();
  }
}
