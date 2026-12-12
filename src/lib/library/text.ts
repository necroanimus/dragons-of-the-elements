const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "were",
  "have", "has", "had", "but", "not", "into", "onto", "about", "then", "than", "them", "they",
  "their", "what", "when", "where", "which", "while", "will", "just", "over", "under", "after",
]);

export function tokens(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP.has(token));
}

/** Lightweight BM25-style score. Higher means the document shares more of the query. */
export function bm25(query: string, document: string, averageLength = 80) {
  const queryTokens = tokens(query);
  const docTokens = tokens(document);
  if (!queryTokens.length || !docTokens.length) return 0;
  const counts = new Map<string, number>();
  for (const token of docTokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  const k1 = 1.2;
  const b = 0.75;
  let score = 0;
  for (const term of new Set(queryTokens)) {
    const frequency = counts.get(term) ?? 0;
    if (!frequency) continue;
    const denom = frequency + k1 * (1 - b + (b * docTokens.length) / averageLength);
    score += (frequency * (k1 + 1)) / denom;
  }
  return score;
}

export function cosine(left: number[], right: number[]) {
  if (!left.length || left.length !== right.length) return 0;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (!leftNorm || !rightNorm) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

export function estimateTokens(text: string) {
  return Math.ceil(text.trim().length / 4);
}

export function chunkText(text: string, size = 480, overlap = 60) {
  const clean = text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length && chunks.length < 30) {
    const end = Math.min(clean.length, start + size);
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}
