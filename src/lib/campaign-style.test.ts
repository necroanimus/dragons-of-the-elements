import { describe, expect, it } from "vitest";
import { buildCompactContext } from "@/lib/library/context";
import { buildSystemPrompt } from "@/lib/gm/prompt";
import { emptyState } from "@/lib/types";
import {
  FANFICTION_NOTICE,
  normalizeCampaignStyle,
  styleContextLine,
  unlimitedBadge,
} from "@/lib/campaign-style";

const base = { title: "Lanterns", setting: "A market.", premise: "Lights fail.", tone: "quiet", gmInstruction: "", opening: "" };

describe("campaign type and rules style", () => {
  it("defaults to canon DoTE with the D&D homebrew", () => {
    const style = normalizeCampaignStyle({});
    expect(style.ok && style.value).toEqual({ campaignType: "dote", universe: "", rulesStyle: "dnd", rulesCustom: "" });
  });

  it("requires a universe for Unlimited and a description for custom rules", () => {
    expect(normalizeCampaignStyle({ campaignType: "unlimited" }).ok).toBe(false);
    expect(normalizeCampaignStyle({ rulesStyle: "custom" }).ok).toBe(false);
    const saved = normalizeCampaignStyle({
      campaignType: "unlimited",
      universe: "DC: The Flash",
      rulesStyle: "custom",
      rulesCustom: "DC homebrew, comic-book tone",
    });
    expect(saved.ok && saved.value.universe).toBe("DC: The Flash");
    expect(unlimitedBadge("unlimited", "DC: The Flash")).toBe("Unlimited · DC: The Flash");
    expect(unlimitedBadge("dote", "")).toBeNull();
  });

  it("puts type, universe, and style into the system prompt and the compact context", () => {
    const style = {
      campaignType: "unlimited" as const,
      universe: "Star Wars",
      rulesStyle: "narrative" as const,
      rulesCustom: "",
    };
    const prompt = buildSystemPrompt({ ...base, ...style }, "Laws.");
    expect(prompt).toContain(FANFICTION_NOTICE);
    expect(prompt).toContain("Star Wars");
    expect(prompt).toContain("steer the player character");
    expect(prompt).toContain("does not permanently die");
    const canon = buildSystemPrompt(base, "Laws.");
    expect(canon).toContain("chakra and essence magic only");
    expect(canon).not.toContain("belong to their owners");
    expect(canon).toContain("does not permanently die");
    const context = buildCompactContext({
      summary: "A lantern went out.",
      state: emptyState(),
      snippets: [],
      styleLine: styleContextLine(style),
    });
    expect(context.text).toContain("Unlimited · Star Wars");
    expect(context.text).toContain("Narrative story engine");
  });
});
