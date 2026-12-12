import { cosine } from "@/lib/library/text";

let disabled = false;
type Extractor = (text: string, options: { pooling: "mean"; normalize: boolean }) => Promise<{ data: ArrayLike<number> }>;
let extractorPromise: Promise<Extractor> | null = null;

async function extractor() {
  if (disabled || process.env.DOTE_EMBEDDINGS === "off") return null;
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const imported = await import("@huggingface/transformers");
      const pipeline = imported.pipeline as (
        task: "feature-extraction",
        model: string,
      ) => Promise<Extractor>;
      if (imported.env) imported.env.cacheDir = process.env.DOTE_MODEL_CACHE?.trim() || `${process.cwd()}/.cache/models`;
      // 8-bit quantized weights keep memory low on small hosts.
      return (pipeline as unknown as (task: string, model: string, options: { dtype: string }) => Promise<Extractor>)(
        "feature-extraction",
        "Xenova/all-MiniLM-L6-v2",
        { dtype: "q8" },
      );
    })().catch((error: unknown) => {
      disabled = true;
      extractorPromise = null;
      const message = error instanceof Error ? error.message : "unavailable";
      console.info(`[library] embeddings unavailable, using keyword search (${message.slice(0, 160)})`);
      throw error;
    });
  }
  try {
    return await extractorPromise;
  } catch {
    return null;
  }
}

export async function embedText(text: string): Promise<number[] | null> {
  const model = await extractor();
  if (!model) return null;
  try {
    const output = await model(text.slice(0, 2000), { pooling: "mean", normalize: true });
    return Array.from(output.data);
  } catch (error) {
    disabled = true;
    const message = error instanceof Error ? error.message : "failed";
    console.info(`[library] embedding failed, using keyword search (${message.slice(0, 160)})`);
    return null;
  }
}

export function parseEmbedding(raw: string): number[] | null {
  if (!raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || !parsed.length || parsed.some((value) => typeof value !== "number")) return null;
    return parsed;
  } catch {
    return null;
  }
}

export { cosine };
