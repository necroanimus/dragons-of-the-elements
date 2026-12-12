export const FANFICTION_NOTICE =
  "Dragons of the Elements Unlimited is non-commercial fan fiction. Characters and settings from other franchises belong to their owners.";

export type CampaignType = "dote" | "unlimited";
export type RulesStyle = "dnd" | "narrative" | "custom";

export type CampaignStyle = {
  campaignType: CampaignType;
  universe: string;
  rulesStyle: RulesStyle;
  rulesCustom: string;
};

export function unlimitedBadge(campaignType: string, universe: string) {
  if (campaignType !== "unlimited") return null;
  const name = universe.trim() || "any universe";
  return `Unlimited · ${name}`;
}

export function rulesLabel(style: { rulesStyle: string; rulesCustom: string }) {
  if (style.rulesStyle === "narrative") return "Narrative story engine";
  if (style.rulesStyle === "custom") return style.rulesCustom.trim() || "Custom rules";
  return "DoTE D&D homebrew";
}

export function normalizeCampaignStyle(input: {
  campaignType?: string;
  universe?: string;
  rulesStyle?: string;
  rulesCustom?: string;
}): { ok: true; value: CampaignStyle } | { ok: false; error: string } {
  const campaignType: CampaignType = input.campaignType === "unlimited" ? "unlimited" : input.campaignType === "dote" || !input.campaignType ? "dote" : "dote";
  if (input.campaignType && input.campaignType !== "dote" && input.campaignType !== "unlimited") {
    return { ok: false, error: "Choose Dragons of the Elements or Unlimited." };
  }
  const universe = (input.universe ?? "").trim().slice(0, 80);
  if (campaignType === "unlimited" && !universe) {
    return { ok: false, error: "Name the universe or franchise for an Unlimited campaign." };
  }
  if (input.rulesStyle && !["dnd", "narrative", "custom"].includes(input.rulesStyle)) {
    return { ok: false, error: "Choose a rules style." };
  }
  const rulesStyle: RulesStyle =
    input.rulesStyle === "narrative" || input.rulesStyle === "custom" ? input.rulesStyle : "dnd";
  const rulesCustom = (input.rulesCustom ?? "").trim().slice(0, 200);
  if (rulesStyle === "custom" && !rulesCustom) {
    return { ok: false, error: "Describe the custom rules style." };
  }
  return {
    ok: true,
    value: {
      campaignType,
      universe: campaignType === "unlimited" ? universe : "",
      rulesStyle,
      rulesCustom: rulesStyle === "custom" ? rulesCustom : "",
    },
  };
}

const GENEROSITY =
  "For every campaign type and every rules style: the player character does not permanently die, a wrong move does not end the chronicle, and you do not offer a choice menu.";

/** Instructions for the system prompt. Generosity applies to every type and style. */
export function styleBrief(style: CampaignStyle) {
  const type =
    style.campaignType === "unlimited"
      ? `Campaign type: Dragons of the Elements Unlimited. Universe/franchise: ${style.universe}. ${FANFICTION_NOTICE} Play in that universe as non-commercial fan fiction. Do not claim those characters or settings as yours.`
      : "Campaign type: Dragons of the Elements. This is the canon Tree of the Granted. Use the handbook's chakra and essence magic only. Do not treat another franchise as the setting.";
  const rules =
    style.rulesStyle === "narrative"
      ? "Rules style: Narrative story engine. Story comes first. You may gently steer the player character until the player redirects you. Dice are light or optional: call for a roll only when the player asks or the moment is truly uncertain. Keep new abilities few, and remind the player of the abilities they already have."
      : style.rulesStyle === "custom"
        ? `Rules style: Custom. Follow this style: ${style.rulesCustom}.`
        : "Rules style: DoTE D&D homebrew. D&D 5e is the base, plus Dragons of the Elements chakra and essence magic. Use classes, levels, dice rolls, and the character sheet.";
  return `${type}\n${rules}\n${GENEROSITY}`;
}

/** One short line for the compact memory brief. */
export function styleContextLine(style: CampaignStyle) {
  const kind = style.campaignType === "unlimited" ? unlimitedBadge(style.campaignType, style.universe) : "Dragons of the Elements";
  return `${kind}; ${rulesLabel(style)}`;
}
