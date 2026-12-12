import { bm25, cosine } from "@/lib/library/text";

export type RankableEntry = {
  id: string;
  campaignId: string | null;
  visibility: string;
  title: string;
  body: string;
  kind: string;
  embedding: number[] | null;
};

export function inRetrievalScope(entry: { campaignId: string | null; visibility: string }, campaignId: string) {
  if (entry.campaignId === campaignId) return true;
  return entry.visibility === "public";
}

export function rankLibrary(
  query: string,
  entries: RankableEntry[],
  scopeCampaignId: string,
  queryEmbedding: number[] | null,
  k = 4,
) {
  const visible = entries.filter((entry) => inRetrievalScope(entry, scopeCampaignId));
  const scored = visible.map((entry) => {
    const keyword = bm25(query, `${entry.title}\n${entry.body}`);
    const keywordUnit = keyword / (keyword + 1);
    const vector = queryEmbedding && entry.embedding ? Math.max(0, cosine(queryEmbedding, entry.embedding)) : 0;
    const score = queryEmbedding && entry.embedding ? vector * 0.65 + keywordUnit * 0.35 : keyword;
    return { entry, score };
  });
  return scored
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, k)
    .map((item) => item.entry);
}
