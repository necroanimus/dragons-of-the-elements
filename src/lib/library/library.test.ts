import { describe, expect, it } from "vitest";
import { buildCompactContext, CONTEXT_TOKEN_BUDGET } from "@/lib/library/context";
import { generousOutcome, suggestChoices } from "@/lib/library/guide";
import { inRetrievalScope, rankLibrary } from "@/lib/library/rank";
import { chunkText, estimateTokens } from "@/lib/library/text";
import { buildTurnPrompt } from "@/lib/gm/prompt";
import { emptyState } from "@/lib/types";

const raft = {
  id: "raft",
  campaignId: "other",
  visibility: "public",
  title: "The lake",
  kind: "choice",
  body: "Other players at this lake built a raft from driftwood and crossed at dusk.",
  embedding: [1, 0, 0],
};
const palace = {
  id: "palace",
  campaignId: "other",
  visibility: "public",
  title: "Asgard",
  kind: "dialogue",
  body: "A tutor waits in the arena with empty hands and talks about sunset bread.",
  embedding: [0, 1, 0],
};
const secret = {
  id: "secret",
  campaignId: "hidden",
  visibility: "private",
  title: "Secret",
  kind: "dialogue",
  body: "The hidden vault password is raft raft raft.",
  embedding: [1, 0, 0],
};
const mine = {
  id: "mine",
  campaignId: "mine",
  visibility: "private",
  title: "My well",
  kind: "memory",
  body: "The garnet well in Harrowgate knows your name.",
  embedding: null,
};

describe("retrieval", () => {
  it("keeps your chronicle and public notes, and leaves out other private notes", () => {
    expect(inRetrievalScope(mine, "mine")).toBe(true);
    expect(inRetrievalScope(raft, "mine")).toBe(true);
    expect(inRetrievalScope(secret, "mine")).toBe(false);
  });

  it("ranks the raft story above an unrelated public note", () => {
    const ranked = rankLibrary("how did players cross the lake on a raft", [raft, palace, secret, mine], "mine", [1, 0, 0], 3);
    expect(ranked.map((entry) => entry.id)).toContain("raft");
    expect(ranked.map((entry) => entry.id)).not.toContain("secret");
    expect(ranked[0]?.id).toBe("raft");
  });

  it("falls back to keywords when there is no embedding", () => {
    const ranked = rankLibrary("garnet well Harrowgate", [palace, mine], "mine", null, 2);
    expect(ranked[0]?.id).toBe("mine");
  });
});

describe("compact context", () => {
  it("stays within a few hundred tokens and does not include a long transcript", () => {
    const long = "The harbor bell rang. ".repeat(400);
    const context = buildCompactContext({
      summary: long,
      state: { ...emptyState(), location: "the canal", threads: ["the last lantern"] },
      snippets: [
        { title: "Lake", body: "Other players at this lake built a raft.", origin: "another chronicle", kind: "choice" },
        { title: "Well", body: long, origin: "this chronicle", kind: "dialogue" },
      ],
    });
    expect(context.tokenEstimate).toBeLessThanOrEqual(CONTEXT_TOKEN_BUDGET);
    expect(estimateTokens(context.text)).toBe(context.tokenEstimate);
    expect(context.text).toContain("the canal");
    expect(context.text).toContain("built a raft");
    const prompt = buildTurnPrompt({
      campaign: { title: "Lanterns", setting: "A market.", premise: "Lights fail.", tone: "quiet", gmInstruction: "", opening: "" },
      character: null,
      state: { ...emptyState(), location: "the canal" },
      summary: long,
      retrieved: context.text,
      action: "I wait.",
      rollResults: null,
    });
    expect(prompt).not.toContain("PLAYER:");
    expect(prompt).not.toContain("TRANSCRIPT:");
    expect(prompt).toContain("built a raft");
  });
});

describe("the no-model guide", () => {
  it("offers a few choices and a generous match for free text", () => {
    const choices = suggestChoices("the canal", ["the lantern-keeper"], ["Build a raft from the moored skiff"]);
    expect(choices.length).toBeGreaterThanOrEqual(3);
    expect(choices.length).toBeLessThanOrEqual(4);
    expect(choices.some((choice) => /raft/i.test(choice))).toBe(true);
    const outcome = generousOutcome("I build a raft", "the canal", [
      { body: "Other players at this lake built a raft and crossed." },
      { body: "The tutor offers bread at sunset." },
    ]);
    expect(outcome.toLowerCase()).toContain("raft");
    expect(outcome.toLowerCase()).not.toContain("game over");
    expect(outcome.toLowerCase()).toContain("still in the story");
  });

  it("chunks an uploaded note into overlapping pieces", () => {
    const chunks = chunkText("word ".repeat(400), 100, 20);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.length).toBeLessThanOrEqual(30);
    expect(chunks[0].length).toBeLessThanOrEqual(100);
  });
});
