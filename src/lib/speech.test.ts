import { describe, expect, it } from "vitest";
import { chunkText } from "@/lib/speech";
import { validSceneFile } from "@/lib/scene-art";

describe("chunkText", () => {
  it("splits long narration into short sentence groups", () => {
    const text = Array.from({ length: 12 }, (_, i) => `The dragon number ${i} circles the golden tree and sings.`).join(" ");
    const chunks = chunkText(text, 120);
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.every((chunk) => chunk.length <= 120)).toBe(true);
  });
  it("strips markdown marks and handles empty text", () => {
    expect(chunkText("**Bold** _move_.")).toEqual(["Bold move."]);
    expect(chunkText("   ")).toEqual([]);
  });
});

describe("validSceneFile", () => {
  it("only allows plain image names", () => {
    expect(validSceneFile("cmxjrx1xf000hus3r1ttil406.jpg")).toBe(true);
    expect(validSceneFile("../etc/passwd")).toBe(false);
    expect(validSceneFile("a.svg")).toBe(false);
  });
});
