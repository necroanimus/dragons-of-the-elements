import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { scenesDir, validSceneFile } from "@/lib/scene-art";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function GET(_request: Request, context: { params: Promise<{ id: string; messageId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id, messageId } = await context.params;
  const campaign = await prisma.campaign.findFirst({ where: { id, ownerId: user.id, kind: "play" }, select: { id: true } });
  if (!campaign) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const message = await prisma.message.findFirst({ where: { id: messageId, campaignId: id }, select: { meta: true } });
  if (!message) return NextResponse.json({ error: "Not found." }, { status: 404 });
  let file: unknown;
  try {
    file = (JSON.parse(message.meta) as { scene?: { file?: unknown } }).scene?.file;
  } catch {
    file = undefined;
  }
  if (!validSceneFile(file)) return NextResponse.json({ error: "No picture yet." }, { status: 404 });
  try {
    const bytes = await fs.readFile(path.join(scenesDir(), file));
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": TYPES[file.split(".").pop() ?? "jpg"] ?? "image/jpeg",
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "The picture file is missing." }, { status: 404 });
  }
}
