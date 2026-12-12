const STORAGE_KEY = "dote-personal-ai";
const DB_NAME = "dote-personal";
const STORE = "notes";
export const PERSONAL_MODEL = "onnx-community/Qwen2.5-0.5B-Instruct";

export function personalAiEnabled() {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(STORAGE_KEY) === "on";
}

export function setPersonalAiEnabled(on: boolean) {
  window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
}

export function webGpuAvailable() {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

type Note = { id?: number; campaignId: string; text: string; createdAt: string };

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function rememberPersonal(campaignId: string, text: string) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add({ campaignId, text: text.slice(0, 2000), createdAt: new Date().toISOString() } satisfies Note);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function recallPersonal(campaignId: string) {
  const db = await openDb();
  const notes = await new Promise<Note[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve((request.result as Note[]).filter((note) => note.campaignId === campaignId));
    request.onerror = () => reject(request.error);
  });
  db.close();
  return notes
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .slice(-8)
    .map((note) => note.text);
}

type Generator = (messages: { role: string; content: string }[], options: Record<string, unknown>) => Promise<unknown>;
let generator: Generator | null = null;
let loading: Promise<Generator> | null = null;

export async function loadPersonalModel(onStatus: (text: string) => void) {
  if (!webGpuAvailable()) throw new Error("WebGPU is not available in this browser.");
  if (generator) return generator;
  if (!loading) {
    loading = (async () => {
      onStatus("Downloading the small narrator. It stays in this browser.");
      const imported = await import("@huggingface/transformers");
      const pipeline = imported.pipeline as (
        task: "text-generation",
        model: string,
        options: { device: "webgpu"; dtype: "q4" },
      ) => Promise<Generator>;
      const ready = await pipeline("text-generation", PERSONAL_MODEL, { device: "webgpu", dtype: "q4" });
      generator = ready;
      onStatus("Personal narrator is ready.");
      return ready;
    })().catch((error) => {
      loading = null;
      throw error;
    });
  }
  return loading;
}

export async function narratePersonally(input: { campaignId: string; scene: string; action: string }) {
  const model = generator ?? (await loadPersonalModel(() => undefined));
  const notes = await recallPersonal(input.campaignId);
  const prompt = [
    "You are a kind Game Master. Never kill the player character. Never offer a menu of choices. Write two short paragraphs.",
    input.scene ? `Scene: ${input.scene.slice(0, 400)}` : "",
    notes.length ? `Your private notes:\n${notes.join("\n").slice(0, 600)}` : "",
    `The player does: ${input.action}`,
  ]
    .filter(Boolean)
    .join("\n");
  const output = await model([{ role: "user", content: prompt }], {
    max_new_tokens: 220,
    temperature: 0.7,
    do_sample: true,
    return_full_text: false,
  });
  const text = readGenerated(output).replace(/\s+/g, " ").trim();
  if (text.length < 20) throw new Error("The personal narrator returned too little.");
  await rememberPersonal(input.campaignId, `You: ${input.action}\nNarrator: ${text.slice(0, 500)}`);
  return text.slice(0, 2000);
}

function readGenerated(output: unknown) {
  if (Array.isArray(output) && output[0] && typeof output[0] === "object" && "generated_text" in output[0]) {
    const generated = (output[0] as { generated_text?: unknown }).generated_text;
    if (typeof generated === "string") return generated;
  }
  if (typeof output === "string") return output;
  return "";
}
