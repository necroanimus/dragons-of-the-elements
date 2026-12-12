export type ClientMessage = {
  id: string;
  role: string;
  content: string;
  meta: Record<string, unknown>;
  createdAt: string;
};

export type PublicUser = {
  id: string;
  email: string;
  displayName: string;
  bio: string;
  createdAt: string;
};

export type StatName =
  | "strength"
  | "dexterity"
  | "constitution"
  | "faith"
  | "wisdom"
  | "incandescence"
  | "intelligence"
  | "soulMatrix"
  | "atherium";

export type CharacterSheet = {
  name: string;
  concept: string;
  focus: string;
  level: number;
  hp: number;
  maxHp: number;
  ac: number;
  strength: number;
  dexterity: number;
  constitution: number;
  faith: number;
  wisdom: number;
  incandescence: number;
  intelligence: number;
  soulMatrix: number;
  atherium: number;
};

export type CharacterState = {
  location: string;
  time: string;
  hp: string;
  conditions: string[];
  npcs: string[];
  threads: string[];
  beat: string;
};

export type RollMode = "normal" | "advantage" | "disadvantage";

export type RollRequest = {
  label: string;
  modifier: number;
  dc: number | null;
  mode: RollMode;
};

export type DieOutcome = "triumph" | "success" | "failure" | "complication" | "unopposed";

export type DieRoll = {
  label: string;
  faces: 20;
  rolls: number[];
  kept: number;
  modifier: number;
  total: number;
  dc: number | null;
  mode: RollMode;
  natural: "none" | "crit" | "fumble";
  outcome: DieOutcome;
};

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export function emptyState(): CharacterState {
  return {
    location: "",
    time: "",
    hp: "",
    conditions: [],
    npcs: [],
    threads: [],
    beat: "",
  };
}

export function safeJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function parseCharacterState(raw: string): CharacterState {
  const data = safeJson<Partial<CharacterState>>(raw, {});
  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 8) : [];
  return {
    location: typeof data.location === "string" ? data.location : "",
    time: typeof data.time === "string" ? data.time : "",
    hp: typeof data.hp === "string" ? data.hp : "",
    conditions: strings(data.conditions),
    npcs: strings(data.npcs),
    threads: strings(data.threads),
    beat: typeof data.beat === "string" ? data.beat : "",
  };
}

export function modifierFor(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function firstSentence(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const match = clean.match(/^(.{1,180}?[.!?])(?:\s|$)/);
  return (match?.[1] ?? clean.slice(0, 180)).trim();
}
