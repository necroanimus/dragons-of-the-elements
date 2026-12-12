// Browser text-to-speech helpers. Everything here runs on the player's device and is free.
let token = 0;

export function ttsSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

function emitSpeaking(speaking: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("dote:narration", { detail: { speaking } }));
}

/** Prefer natural-sounding English voices, then Google/Apple voices, then anything English. */
export function pickVoice(): SpeechSynthesisVoice | null {
  if (!ttsSupported()) return null;
  const english = window.speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith("en"));
  if (!english.length) return null;
  const score = (voice: SpeechSynthesisVoice) => {
    const name = voice.name.toLowerCase();
    let points = 0;
    if (/natural|neural|enhanced|premium/.test(name)) points += 5;
    if (name.includes("google")) points += 3;
    if (/samantha|daniel|karen|serena|aria|jenny|guy|libby|ryan|moira|tessa/.test(name)) points += 2;
    if (/^en[-_](us|gb)$/i.test(voice.lang)) points += 2;
    if (voice.localService) points += 0.5;
    if (/espeak|compact/.test(name)) points -= 3;
    return points;
  };
  return english.sort((a, b) => score(b) - score(a))[0];
}

/** Split into sentence-sized pieces. Some browsers cut off long utterances. */
export function chunkText(text: string, max = 220): string[] {
  const clean = text.replace(/[*_#>`~]/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+[.!?…]+["”')\]]*|[^.!?…]+$/g) ?? [clean];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const piece = sentence.trim();
    if (!piece) continue;
    if ((current + " " + piece).trim().length <= max) {
      current = (current + " " + piece).trim();
    } else {
      if (current) chunks.push(current);
      if (piece.length <= max) {
        current = piece;
      } else {
        const words = piece.split(" ");
        current = "";
        for (const word of words) {
          if ((current + " " + word).trim().length > max) {
            chunks.push(current);
            current = word;
          } else {
            current = (current + " " + word).trim();
          }
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function stopNarration() {
  token += 1;
  if (ttsSupported()) window.speechSynthesis.cancel();
  emitSpeaking(false);
}

export function startNarration(text: string, onDone: () => void) {
  if (!ttsSupported()) return onDone();
  stopNarration();
  const mine = token;
  const chunks = chunkText(text);
  if (!chunks.length) return onDone();
  const voice = pickVoice();
  let index = 0;
  emitSpeaking(true);
  const finish = () => {
    if (mine !== token) return;
    emitSpeaking(false);
    onDone();
  };
  const next = () => {
    if (mine !== token) return;
    if (index >= chunks.length) return finish();
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    index += 1;
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "en-US";
    utterance.rate = 0.95;
    utterance.onend = next;
    utterance.onerror = (event) => {
      if (event.error === "canceled" || event.error === "interrupted") return;
      finish();
    };
    window.speechSynthesis.speak(utterance);
  };
  // A short pause after cancel() makes Chrome reliably start the new speech.
  window.setTimeout(next, 60);
}

type RecognitionResultList = ArrayLike<ArrayLike<{ transcript: string }>>;
export interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: RecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export function getRecognition(): (new () => RecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
