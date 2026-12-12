import { afterEach, describe, expect, it, vi } from "vitest";
import { completeWithChain, providerChain } from "@/lib/gm/provider";
import { resolvePlayerTurn } from "@/lib/gm/turn";
import { emptyState, type CharacterSheet, type ChatMessage } from "@/lib/types";

const saved = {
  gemini: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL,
  groq: process.env.GROQ_API_KEY,
  groqModel: process.env.GROQ_MODEL,
  huggingface: process.env.HF_TOKEN,
  hfModel: process.env.HF_MODEL,
};

function restore(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function clearKeys() {
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
  delete process.env.GROQ_API_KEY;
  delete process.env.GROQ_MODEL;
  delete process.env.HF_TOKEN;
  delete process.env.HF_MODEL;
}

function reply(content: string, status = 200) {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  restore("GEMINI_API_KEY", saved.gemini);
  restore("GEMINI_MODEL", saved.geminiModel);
  restore("GROQ_API_KEY", saved.groq);
  restore("GROQ_MODEL", saved.groqModel);
  restore("HF_TOKEN", saved.huggingface);
  restore("HF_MODEL", saved.hfModel);
});

describe("provider chain", () => {
  it("orders Gemini, Groq, Hugging Face, then the mock", () => {
    clearKeys();
    process.env.GEMINI_API_KEY = "gemini-key";
    process.env.GROQ_API_KEY = "groq-key";
    process.env.HF_TOKEN = "hf-key";
    expect(providerChain().map((provider) => provider.id)).toEqual(["gemini", "groq", "huggingface", "mock"]);
    expect(providerChain()[0].label).toContain("gemini-3.5-flash-lite");
    expect(providerChain()[1].label).toContain("openai/gpt-oss-120b");
  });

  it("skips hosts whose keys are missing", () => {
    clearKeys();
    process.env.GROQ_API_KEY = "groq-key";
    expect(providerChain().map((provider) => provider.id)).toEqual(["groq", "mock"]);
  });

  it("asks Gemini first and stops when it answers", async () => {
    clearKeys();
    process.env.GEMINI_API_KEY = "gemini-key";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
    process.env.GROQ_API_KEY = "groq-key";
    const urls: string[] = [];
    let model = "";
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      urls.push(String(input));
      model = JSON.parse(String(init?.body)).model;
      const headers = new Headers(init?.headers);
      expect(headers.get("authorization")).toBe("Bearer gemini-key");
      return reply("The well is quiet.");
    });
    const result = await completeWithChain(providerChain(), [{ role: "user", content: "look" }]);
    expect(result.provider.id).toBe("gemini");
    expect(result.mockedBecause).toBeUndefined();
    expect(result.text).toBe("The well is quiet.");
    expect(urls).toEqual(["https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"]);
    expect(model).toBe("gemini-3.5-flash-lite");
  });

  it("falls through to Groq when Gemini is rate-limited", async () => {
    clearKeys();
    process.env.GEMINI_API_KEY = "gemini-key";
    process.env.GROQ_API_KEY = "groq-key";
    process.env.HF_TOKEN = "hf-key";
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("generativelanguage.googleapis.com")) return reply("", 429);
      if (url.includes("api.groq.com")) {
        expect(JSON.parse(String(init?.body)).model).toBe("openai/gpt-oss-120b");
        expect(new Headers(init?.headers).get("authorization")).toBe("Bearer groq-key");
        return reply("Groq keeps the tale.");
      }
      throw new Error(`unexpected host ${url}`);
    });
    const result = await completeWithChain(providerChain(), [{ role: "user", content: "act" } satisfies ChatMessage]);
    expect(result.provider.id).toBe("groq");
    expect(result.provider.label).toContain("Groq");
    expect(urls.map((url) => new URL(url).host)).toEqual([
      "generativelanguage.googleapis.com",
      "api.groq.com",
    ]);
  });

  it("uses Hugging Face only after Gemini and Groq fail", async () => {
    clearKeys();
    process.env.GEMINI_API_KEY = "gemini-key";
    process.env.GROQ_API_KEY = "groq-key";
    process.env.HF_TOKEN = "hf-key";
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("huggingface.co")) return reply("The harbor answers.");
      return reply("no", 500);
    });
    const result = await completeWithChain(providerChain(), [{ role: "user", content: "wait" }]);
    expect(result.provider.id).toBe("huggingface");
    expect(urls.map((url) => new URL(url).host)).toEqual([
      "generativelanguage.googleapis.com",
      "api.groq.com",
      "router.huggingface.co",
    ]);
  });

  it("lands on a labeled mock when every host fails, and still keeps memory", async () => {
    clearKeys();
    process.env.GEMINI_API_KEY = "gemini-key";
    process.env.GROQ_API_KEY = "groq-key";
    vi.stubGlobal("fetch", async () => reply("slow", 429));
    const hero: CharacterSheet = {
      name: "Mira",
      concept: "a cartographer",
      focus: "Essence · Wind (Mind)",
      level: 1,
      hp: 12,
      maxHp: 12,
      ac: 12,
      strength: 10,
      dexterity: 14,
      constitution: 12,
      faith: 14,
      wisdom: 12,
      incandescence: 11,
      intelligence: 10,
      soulMatrix: 10,
      atherium: 12,
    };
    const result = await resolvePlayerTurn({
      chain: providerChain(),
      campaign: {
        title: "Lanterns",
        setting: "A lantern market in Midgard.",
        premise: "The lanterns are going out.",
        tone: "quiet",
        gmInstruction: "",
        opening: "",
        summary: "",
        characterState: emptyState(),
      },
      character: hero,
      history: [],
      playerText: "I sit and listen to the rain",
    });
    const narration = result.messages.at(-1);
    expect(narration?.meta.providerId).toBe("mock");
    expect(String(narration?.meta.providerLabel)).toContain("Mock GM");
    expect(String(narration?.meta.providerLabel)).toContain("HTTP 429");
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.characterState.location.length).toBeGreaterThan(0);
  });
});
