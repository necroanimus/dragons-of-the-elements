import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { acceptedDocument, documentChunks, textFromDocument } from "@/lib/library/documents";
import { addLibraryEntries, libraryVisibility } from "@/lib/library/store";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const campaign = await prisma.campaign.findFirst({ where: { id, ownerId: user.id, kind: "play" } });
  if (!campaign) return NextResponse.json({ error: "That chronicle is not yours." }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file first." }, { status: 400 });
  const problem = acceptedDocument(file.name, file.size);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  let text = "";
  try {
    text = await textFromDocument(file.name, new Uint8Array(await file.arrayBuffer()));
  } catch {
    return NextResponse.json({ error: "That file could not be read." }, { status: 400 });
  }
  const chunks = documentChunks(file.name, text);
  if (!chunks.length) return NextResponse.json({ error: "No text was found in that file." }, { status: 400 });

  const visibility = libraryVisibility(campaign.visibility);
  await addLibraryEntries(
    chunks.map((chunk) => ({
      userId: user.id,
      campaignId: campaign.id,
      kind: "document" as const,
      visibility,
      title: chunk.title,
      body: chunk.body,
      sourceName: file.name,
    })),
  );
  return NextResponse.json({ chunks: chunks.length, name: file.name });
}
