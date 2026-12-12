import { promises as fs } from "node:fs";
import path from "node:path";
import { completeWithChain, providerChain } from "@/lib/gm/provider";

export const STYLE_SUFFIX = "epic fantasy digital painting, dramatic lighting, rich detail, no text, no watermark";
const UA = "DragonsOfTheElements/1.0 (scene art for a free tabletop game site)";
const MAX_STORE_BYTES = 350 * 1024 * 1024; // the free volume is 500 MB
const DAILY_LIMIT = 25;

export type SceneRecord = {
  file: string;
  source: "pollinations" | "openverse";
  prompt: string;
  attribution?: string;
  license?: string;
  licenseUrl?: string;
  landingUrl?: string;
};

export function scenesDir() {
  const url = process.env.DATABASE_URL || "";
  let base = path.join(process.cwd(), "data");
  if (url.startsWith("file:") && url.slice(5).startsWith("/")) base = path.dirname(url.slice(5));
  return path.join(base, "scenes");
}

export function validSceneFile(name: unknown): name is string {
  return typeof name === "string" && /^[a-z0-9]+\.(jpg|png|webp)$/.test(name);
}

/* One picture at a time per player, and a daily cap, to protect the free quotas. */
const busy = new Set<string>();
const daily = new Map<string, { day: string; count: number }>();

export function claimSlot(userId: string): { ok: true; release: () => void } | { ok: false; error: string } {
  if (busy.has(userId)) return { ok: false, error: "One picture at a time. Wait for the current one to finish." };
  const day = new Date().toISOString().slice(0, 10);
  const entry = daily.get(userId);
  const count = entry && entry.day === day ? entry.count : 0;
  if (count >= DAILY_LIMIT) return { ok: false, error: "That is enough pictures for today. Try again tomorrow." };
  busy.add(userId);
  daily.set(userId, { day, count: count + 1 });
  return { ok: true, release: () => void busy.delete(userId) };
}

const STOP = new Set(
  "about above after again against because before being below between could during every first found from have into just more most other over said should since some still such than that their them then there these they this those through under until upon very were what when where which while with without would your you're".split(" "),
);

function heuristic(reply: string) {
  const clean = reply.replace(/[*_#>`]/g, "").replace(/\s+/g, " ").trim();
  const sentences = clean.split(/(?<=[.!?])\s+/).filter((s) => !/^["“]/.test(s));
  const prompt = sentences.slice(0, 2).join(" ").slice(0, 320);
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const word of clean.toLowerCase().match(/[a-z]{5,}/g) ?? []) {
    if (STOP.has(word) || seen.has(word)) continue;
    seen.add(word);
    keywords.push(word);
    if (keywords.length === 4) break;
  }
  return { prompt: prompt || "a fantasy landscape with a dragon", keywords };
}

/** Ask the app's own free Gemini/Groq chain to condense the reply into a picture prompt. */
export async function buildScenePrompt(reply: string): Promise<{ prompt: string; keywords: string[] }> {
  const fallback = heuristic(reply);
  try {
    const result = await completeWithChain(
      providerChain(),
      [
        {
          role: "system",
          content:
            "You turn a fantasy story passage into an image prompt. Reply on ONE line in exactly this form: <visual prompt> || <four search keywords separated by commas>. The visual prompt is at most 45 words and describes only what can be seen: setting, subjects, lighting, mood. No dialogue, no names of real people, no text in the picture, nothing gory. The keywords are plain nouns for a stock-photo search.",
        },
        { role: "user", content: reply.slice(0, 1800) },
      ],
      { maxTokens: 500, temperature: 0.5 },
    );
    if (result.provider.id === "mock") return fallback;
    const line = result.text.replace(/\s+/g, " ").replace(/^prompt:\s*/i, "").trim();
    const [rawPrompt, rawKeywords] = line.split("||");
    const prompt = (rawPrompt ?? "").replace(/["“”]/g, "").trim().slice(0, 400);
    const keywords = (rawKeywords ?? "")
      .split(",")
      .map((word) => word.replace(/[^a-zA-Z ]/g, "").trim())
      .filter(Boolean)
      .slice(0, 4);
    if (prompt.length < 12) return fallback;
    return { prompt, keywords: keywords.length ? keywords : fallback.keywords };
  } catch {
    return fallback;
  }
}

async function fetchImage(url: string, timeoutMs: number) {
  const response = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "*/*" },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const type = (response.headers.get("content-type") || "").split(";")[0].trim();
  if (!/^image\/(jpeg|png|webp)$/.test(type)) throw new Error("not an image");
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 4000 || buffer.length > 3_000_000) throw new Error("unexpected image size");
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  return { buffer, ext };
}

async function pollinations(prompt: string) {
  const text = encodeURIComponent(`${prompt}, ${STYLE_SUFFIX}`.slice(0, 900));
  // The free keyless service is busy at times (HTTP 503), so try the default model a few times.
  // Other models answer HTTP 402 (paid), so they are never used.
  const variants = ["", "", ""];
  let lastError: unknown = new Error("no attempt");
  for (const [index, variant] of variants.entries()) {
    const seed = Math.floor(Math.random() * 1_000_000);
    try {
      return await fetchImage(`https://image.pollinations.ai/prompt/${text}?width=768&height=512&nologo=true&seed=${seed}${variant}`, 35_000);
    } catch (error) {
      lastError = error;
      console.info(`[scene] Pollinations attempt ${index + 1} failed (${error instanceof Error ? error.message.slice(0, 80) : "failed"})`);
      await new Promise((resolve) => setTimeout(resolve, 3500));
    }
  }
  throw lastError;
}

type OpenverseHit = {
  title?: string;
  creator?: string;
  license?: string;
  license_version?: string;
  license_url?: string;
  foreign_landing_url?: string;
  thumbnail?: string;
  url?: string;
  provider?: string;
};

/** Free-licensed pictures from Openverse (Creative Commons and public domain). */
async function openverse(keywords: string[]) {
  const queries = [keywords.join(" "), keywords.slice(0, 2).join(" "), "fantasy dragon"].filter((q) => q.trim());
  for (const query of queries) {
    const api = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license_type=commercial&mature=false&page_size=10&extension=jpg`;
    const response = await fetch(api, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (!response?.ok) {
      console.info(`[scene] Openverse search "${query}" failed (HTTP ${response?.status ?? "no answer"})`);
      continue;
    }
    const data = (await response.json().catch(() => ({}))) as { results?: OpenverseHit[] };
    console.info(`[scene] Openverse search "${query}" found ${data.results?.length ?? 0}`);
    for (const hit of data.results ?? []) {
      const source = hit.thumbnail || hit.url;
      if (!source) continue;
      try {
        const image = await fetchImage(source, 25_000);
        const license = `${(hit.license || "").toUpperCase()} ${hit.license_version || ""}`.trim();
        return {
          ...image,
          attribution: `"${(hit.title || "Untitled").slice(0, 120)}" by ${(hit.creator || "unknown").slice(0, 80)} via Openverse${hit.provider ? ` (${hit.provider})` : ""}`,
          license: license || "Creative Commons",
          licenseUrl: hit.license_url,
          landingUrl: hit.foreign_landing_url,
        };
      } catch (error) {
        console.info(`[scene] Openverse picture skipped (${error instanceof Error ? error.message.slice(0, 80) : "failed"})`);
      }
    }
  }
  throw new Error("No free picture was found");
}

async function dirSize(dir: string) {
  try {
    let total = 0;
    for (const name of await fs.readdir(dir)) total += (await fs.stat(path.join(dir, name))).size;
    return total;
  } catch {
    return 0;
  }
}

/** Pollinations first (keyless AI art), then a free-licensed picture. Saved on the volume, once per reply. */
export async function generateScene(messageId: string, reply: string): Promise<SceneRecord> {
  const dir = scenesDir();
  await fs.mkdir(dir, { recursive: true });
  if ((await dirSize(dir)) > MAX_STORE_BYTES) throw new Error("The picture shelf is full.");
  const { prompt, keywords } = await buildScenePrompt(reply);
  const stem = messageId.toLowerCase().replace(/[^a-z0-9]/g, "");
  try {
    if (process.env.DOTE_SCENE_SOURCE === "openverse") throw new Error("generator turned off");
    const image = await pollinations(prompt);
    const file = `${stem}.${image.ext}`;
    await fs.writeFile(path.join(dir, file), image.buffer);
    return { file, source: "pollinations", prompt };
  } catch (error) {
    console.info(`[scene] image generator unavailable, searching free pictures (${error instanceof Error ? error.message.slice(0, 120) : "failed"})`);
  }
  const found = await openverse(keywords);
  const file = `${stem}.${found.ext}`;
  await fs.writeFile(path.join(dir, file), found.buffer);
  return {
    file,
    source: "openverse",
    prompt,
    attribution: found.attribution,
    license: found.license,
    licenseUrl: found.licenseUrl,
    landingUrl: found.landingUrl,
  };
}
