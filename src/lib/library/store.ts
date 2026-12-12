import { prisma } from "@/lib/db";
import { embedText, parseEmbedding } from "@/lib/library/embed";
import { rankLibrary, type RankableEntry } from "@/lib/library/rank";
import { tokens } from "@/lib/library/text";

export type LibraryKind = "adventure" | "synopsis" | "memory" | "dialogue" | "choice" | "document";

export function libraryVisibility(campaignVisibility: string): "public" | "private" {
  return campaignVisibility === "private" ? "private" : "public";
}

async function attachEmbedding(id: string, body: string) {
  const vector = await embedText(body);
  if (!vector) return;
  await prisma.libraryEntry.update({ where: { id }, data: { embedding: JSON.stringify(vector) } });
}

export async function addLibraryEntries(
  entries: {
    userId: string;
    campaignId: string;
    kind: LibraryKind;
    visibility: "public" | "private";
    title: string;
    body: string;
    sourceName?: string;
  }[],
) {
  const created = [];
  for (const entry of entries) {
    const body = entry.body.trim();
    if (!body) continue;
    created.push(
      await prisma.libraryEntry.create({
        data: {
          userId: entry.userId,
          campaignId: entry.campaignId,
          kind: entry.kind,
          visibility: entry.visibility,
          title: entry.title.slice(0, 140),
          body: body.slice(0, 4000),
          sourceName: entry.sourceName ?? "",
        },
      }),
    );
  }
  for (const entry of created) {
    void attachEmbedding(entry.id, entry.body).catch(() => undefined);
  }
  return created;
}

export async function upsertChronicleMemory(input: {
  userId: string;
  campaignId: string;
  visibility: "public" | "private";
  title: string;
  summary: string;
  stateText: string;
}) {
  for (const [kind, body] of [
    ["synopsis", input.summary],
    ["memory", input.stateText],
  ] as const) {
    if (!body.trim()) continue;
    const existing = await prisma.libraryEntry.findFirst({ where: { campaignId: input.campaignId, kind } });
    if (existing) {
      await prisma.libraryEntry.update({
        where: { id: existing.id },
        data: { body: body.slice(0, 4000), visibility: input.visibility, title: input.title.slice(0, 140), embedding: "" },
      });
      void attachEmbedding(existing.id, body).catch(() => undefined);
    } else {
      await addLibraryEntries([
        { userId: input.userId, campaignId: input.campaignId, kind, visibility: input.visibility, title: input.title, body },
      ]);
    }
  }
}

export async function retrieveSnippets(campaignId: string, query: string, k = 4) {
  const [own, shared] = await Promise.all([
    prisma.libraryEntry.findMany({
      where: { campaignId },
      orderBy: { createdAt: "desc" },
      take: 80,
      include: { campaign: { select: { title: true } } },
    }),
    prisma.libraryEntry.findMany({
      where: { visibility: "public", NOT: { campaignId } },
      orderBy: { createdAt: "desc" },
      take: 80,
      include: { campaign: { select: { title: true } } },
    }),
  ]);
  const queryEmbedding = tokens(query).length ? await embedText(query) : null;
  const ranked = rankLibrary(
    query,
    [...own, ...shared].map(
      (entry): RankableEntry => ({
        id: entry.id,
        campaignId: entry.campaignId,
        visibility: entry.visibility,
        title: entry.title,
        body: entry.body,
        kind: entry.kind,
        embedding: parseEmbedding(entry.embedding),
      }),
    ),
    campaignId,
    queryEmbedding,
    k,
  );
  const byId = new Map([...own, ...shared].map((entry) => [entry.id, entry]));
  return ranked.map((entry) => {
    const row = byId.get(entry.id);
    return {
      id: entry.id,
      kind: entry.kind,
      title: entry.title,
      body: entry.body,
      visibility: entry.visibility,
      campaignId: entry.campaignId,
      campaignTitle: row?.campaign?.title ?? "a chronicle",
      origin: entry.campaignId === campaignId ? "this chronicle" : "another chronicle",
    };
  });
}

export async function setCampaignVisibility(userId: string, campaignId: string, visibility: "public" | "private") {
  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, ownerId: userId, kind: "play" } });
  if (!campaign) return null;
  await prisma.$transaction([
    prisma.campaign.update({ where: { id: campaignId }, data: { visibility } }),
    prisma.libraryEntry.updateMany({ where: { campaignId }, data: { visibility } }),
  ]);
  return visibility;
}
