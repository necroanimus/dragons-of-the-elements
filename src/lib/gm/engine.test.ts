import { afterEach, describe, expect, it } from "vitest";
import { heuristicCheck } from "@/lib/checks";
import { rollD20 } from "@/lib/dice";
import { extractCompletionText } from "@/lib/gm/huggingface";
import type { CompleteOptions, LlmProvider } from "@/lib/gm/llm";
import { gameKnowledge } from "@/lib/gm/knowledge";
import { MockProvider } from "@/lib/gm/mock";
import { parseGmOutput } from "@/lib/gm/parse";
import { buildTurnPrompt, readTurnPrompt } from "@/lib/gm/prompt";
import { providerChain } from "@/lib/gm/provider";
import { resolvePlayerTurn } from "@/lib/gm/turn";
import { nextLocation } from "@/lib/gm/scene";
import { appendBeat } from "@/lib/memory";
import { emptyState, type CharacterSheet, type ChatMessage } from "@/lib/types";

const hero: CharacterSheet = {
  name: "Mira",
  concept: "a harbor cartographer who dreams in wind",
  focus: "Essence · Wind (Mind)",
  level: 1,
  hp: 12,
  maxHp: 12,
  ac: 14,
  strength: 8,
  dexterity: 16,
  constitution: 12,
  faith: 14,
  wisdom: 13,
  incandescence: 11,
  intelligence: 10,
  soulMatrix: 10,
  atherium: 12,
};

const campaign = {
  title: "Lanterns",
  setting: "A lantern market in Midgard.",
  premise: "The lanterns are going out one by one, and something in the dark is learning names.",
  tone: "quiet and uncanny",
  gmInstruction: "",
  opening: "",
  summary: "",
  characterState: emptyState(),
};

class RecordingProvider extends MockProvider implements LlmProvider {
  prompts: string[] = [];
  async complete(messages: ChatMessage[], options?: CompleteOptions) {
    this.prompts.push(messages.map((message) => message.content).join("\n"));
    return super.complete(messages, options);
  }
}

function scripted(values: number[]) {
  let index = 0;
  return () => values[index++] ?? 0.5;
}

describe("dice", () => {
  it("keeps the higher d20 with advantage and names a natural 20 a triumph", () => {
    const roll = rollD20({ label: "Attack", modifier: 2, dc: 15, mode: "advantage" }, scripted([0, 0.99]));
    expect(roll.rolls).toEqual([1, 20]);
    expect(roll.kept).toBe(20);
    expect(roll.total).toBe(22);
    expect(roll.outcome).toBe("triumph");
  });

  it("treats a natural 1 as a complication", () => {
    const roll = rollD20({ label: "Stealth", modifier: 5, dc: 10, mode: "normal" }, scripted([0]));
    expect(roll.kept).toBe(1);
    expect(roll.outcome).toBe("complication");
  });
});

describe("parser and memory", () => {
  it("reads a roll request and a narration state block", () => {
    const roll = parseGmOutput("Sure.\nROLL\n- Dexterity (stealth) | +4 | 14 | advantage\n");
    expect(roll.mode).toBe("roll");
    expect(roll.checks[0]).toMatchObject({ label: "Dexterity (stealth)", modifier: 4, dc: 14, mode: "advantage" });

    const scene = parseGmOutput("NARRATE\nThe well breathes.\n\nSTATE\nlocation: Harrowgate\ntime: night\nhp: Mira 12/12\nconditions: none\nnpcs: the fisher\nthreads: the well knows your name\nbeat: The well spoke.\n");
    expect(scene.narration).toContain("The well breathes");
    expect(scene.statePatch.location).toBe("Harrowgate");
    expect(scene.statePatch.threads).toEqual(["the well knows your name"]);
  });

  it("folds old beats when the summary grows", () => {
    let summary = "";
    for (let i = 0; i < 14; i += 1) summary = appendBeat(summary, `Beat number ${i} happened in the harbor.`);
    expect(summary.split("\n").filter((line) => line.startsWith("•")).length).toBeLessThanOrEqual(12);
    expect(summary).toContain("Earlier beats");
  });

  it("round-trips the turn prompt", () => {
    const prompt = buildTurnPrompt({
      campaign,
      character: hero,
      state: { ...emptyState(), location: "the east stall" },
      summary: "• A lantern went out.",
      retrieved: "SUMMARY:\n• A lantern went out.\nRETRIEVED:\n(none yet)",
      action: "I wait.",
      rollResults: null,
    });
    const fields = readTurnPrompt(prompt);
    expect(fields.action).toBe("I wait.");
    expect(fields.location).toBe("the east stall");
    expect(fields.character).toContain("Mira");
    expect(fields.summary).toContain("lantern");
  });

  it("keeps a destination shorter than the rest of the sentence", () => {
    const place = nextLocation({
      campaign: "Lanterns",
      setting: "A night market.",
      premise: "",
      tone: "",
      location: "unestablished",
      time: "",
      threads: "",
      npcs: "",
      conditions: "",
      hpNote: "none",
      summary: "",
      character: "",
      transcript: "",
      rollResults: "none",
      action: "I walk to the canal and listen.",
    });
    expect(place).toBe("the canal");
  });
});

function restoreKey(name: "GEMINI_API_KEY" | "GROQ_API_KEY" | "HF_TOKEN", value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

describe("the game master", () => {
  const previous = {
    gemini: process.env.GEMINI_API_KEY,
    groq: process.env.GROQ_API_KEY,
    huggingface: process.env.HF_TOKEN,
    hfModel: process.env.HF_MODEL,
  };

  afterEach(() => {
    restoreKey("GEMINI_API_KEY", previous.gemini);
    restoreKey("GROQ_API_KEY", previous.groq);
    restoreKey("HF_TOKEN", previous.huggingface);
    if (previous.hfModel === undefined) delete process.env.HF_MODEL;
    else process.env.HF_MODEL = previous.hfModel;
  });

  it("uses the mock when no provider keys are set", () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.HF_TOKEN;
    const chain = providerChain();
    expect(chain.map((provider) => provider.id)).toEqual(["mock"]);
    expect(chain[0].label).toContain("GEMINI_API_KEY");
  });

  it("keeps Hugging Face behind the chain when only its token exists", () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.HF_MODEL;
    process.env.HF_TOKEN = "test-token";
    expect(providerChain().map((provider) => provider.id)).toEqual(["huggingface", "mock"]);
    expect(providerChain()[0].label).toContain("Llama-3.1-8B-Instruct");
  });

  it("carries the generosity laws and the rules reference", () => {
    const knowledge = gameKnowledge();
    expect(knowledge).toContain("do not permanently die");
    expect(knowledge).toContain("Incandescence");
    expect(knowledge).toContain("Tree of the Granted");
  });

  it("rolls on the server for an attack, narrates a quiet act, and remembers the place", async () => {
    const provider = new RecordingProvider("HF_TOKEN is not set");
    const attack = await resolvePlayerTurn({
      chain: [provider],
      campaign,
      character: hero,
      history: [],
      playerText: "I attack the thing hiding in the unlit stall",
      rng: scripted([0.5]),
    });
    const dice = attack.messages.find((message) => message.role === "dice");
    expect(dice?.content).toContain("success");
    expect(dice?.content).toContain("+3");
    expect(heuristicCheck("I attack the thing", hero)?.label).toBe("Attack roll");
    const narration = attack.messages.at(-1)?.content ?? "";
    expect(narration.toLowerCase()).not.toContain("game over");
    expect(narration.toLowerCase()).not.toContain("choose a or b");
    expect(attack.messages.at(-1)?.meta.providerLabel).toContain("Mock GM");

    const quiet = await resolvePlayerTurn({
      chain: [provider],
      campaign: { ...campaign, summary: attack.summary, characterState: attack.characterState },
      character: hero,
      history: attack.messages,
      playerText: "I sit on the steps and listen to the rain",
    });
    expect(quiet.messages.some((message) => message.role === "dice")).toBe(false);
    expect(attack.characterState.location.length).toBeGreaterThan(0);
    expect(provider.prompts.some((prompt) => prompt.includes(`LOCATION: ${attack.characterState.location}`))).toBe(true);
    expect(attack.summary.length).toBeGreaterThan(0);
    expect(quiet.summary.length).toBeGreaterThan(attack.summary.length);
  });
});

describe("huggingface adapter", () => {
  it("reads string and array completion content", () => {
    expect(extractCompletionText({ choices: [{ message: { content: "Hello" } }] })).toBe("Hello");
    expect(
      extractCompletionText({ choices: [{ message: { content: [{ type: "text", text: "Hail" }] } }] }),
    ).toBe("Hail");
    expect(() => extractCompletionText({ choices: [] })).toThrow(/no choices/);
  });
});
