import { styleBrief, type CampaignStyle } from "@/lib/campaign-style";
import { modifierFor, type CharacterSheet, type CharacterState } from "@/lib/types";

export type PromptCampaign = {
  title: string;
  setting: string;
  premise: string;
  tone: string;
  gmInstruction: string;
  opening: string;
} & Partial<CampaignStyle>;

function oneLine(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function characterBlock(character: CharacterSheet | null) {
  if (!character) {
    return "No character sheet yet. Address them as a newly Gifted soul. They may name themselves by acting.";
  }
  const mod = (label: string, score: number) => {
    const value = modifierFor(score);
    return `${label} ${score} (${value >= 0 ? "+" : ""}${value})`;
  };
  return [
    `Name: ${oneLine(character.name)}`,
    `Concept: ${oneLine(character.concept)}`,
    `Focus: ${oneLine(character.focus)}`,
    `Level ${character.level}. HP ${character.hp}/${character.maxHp}. AC ${character.ac}.`,
    [
      mod("Strength", character.strength),
      mod("Dexterity", character.dexterity),
      mod("Constitution", character.constitution),
      mod("Faith", character.faith),
      mod("Wisdom", character.wisdom),
      mod("Incandescence", character.incandescence),
      mod("Intelligence", character.intelligence),
      mod("Soul Matrix", character.soulMatrix),
      mod("Atherium", character.atherium),
    ].join("; "),
  ].join("\n");
}

export function buildSystemPrompt(campaign: PromptCampaign, knowledge: string) {
  const instruction = campaign.gmInstruction.trim()
    ? `Campaign instruction, under the laws already stated:\n${campaign.gmInstruction.trim()}`
    : "Campaign instruction: none beyond the setting, premise, and tone.";
  const brief = knowledge.length > 2800 ? `${knowledge.slice(0, 2800).trim()}\n…` : knowledge;
  const framing = styleBrief({
    campaignType: campaign.campaignType === "unlimited" ? "unlimited" : "dote",
    universe: campaign.universe ?? "",
    rulesStyle: campaign.rulesStyle === "narrative" || campaign.rulesStyle === "custom" ? campaign.rulesStyle : "dnd",
    rulesCustom: campaign.rulesCustom ?? "",
  });
  return `${brief}

This chronicle:
Title: ${oneLine(campaign.title)}
Setting: ${campaign.setting.trim()}
Premise: ${campaign.premise.trim()}
Tone: ${oneLine(campaign.tone)}
${framing}
${instruction}

Retrieved notes are reminders, not a script. A note from another chronicle may echo in if it fits, the way other players at a lake once built a raft. Do not treat a stranger's private tale as if that person were standing here.

Output format. Use it exactly.

If you need a d20 and ROLL RESULTS are not already in the message, reply with only:

ROLL
- Check name | integer modifier | DC or ? | normal

You may list up to three checks. Then stop.

Otherwise reply with:

NARRATE
The scene, 2 to 4 paragraphs.

STATE
location: a short place
time: a short time
hp: Name current/max, or unchanged
conditions: comma list, or none
npcs: comma list, or none
threads: semicolon-separated open threads
beat: one sentence of what just changed`;
}

export function buildTurnPrompt(input: {
  campaign: PromptCampaign;
  character: CharacterSheet | null;
  state: CharacterState;
  summary: string;
  retrieved?: string;
  action: string;
  rollResults: string | null;
}) {
  const hpNote =
    input.character && input.character.hp <= 0
      ? `${input.character.name} is at 0 HP and must be returned to the tale before any new harm. They are not dead.`
      : "none";
  return [
    `CAMPAIGN: ${oneLine(input.campaign.title).slice(0, 120)}`,
    `SETTING: ${oneLine(input.campaign.setting).slice(0, 220)}`,
    `PREMISE: ${oneLine(input.campaign.premise).slice(0, 220)}`,
    `TONE: ${oneLine(input.campaign.tone).slice(0, 120)}`,
    `LOCATION: ${oneLine(input.state.location || "unestablished")}`,
    `TIME: ${oneLine(input.state.time || "unestablished")}`,
    `THREADS: ${oneLine(input.state.threads.join("; ") || "none yet")}`,
    `NPCS: ${oneLine(input.state.npcs.join("; ") || "none yet")}`,
    `CONDITIONS: ${oneLine(input.state.conditions.join("; ") || "none")}`,
    `HP_NOTE: ${oneLine(hpNote)}`,
    `CHARACTER:\n${characterBlock(input.character)}`,
    input.retrieved?.trim() || "SUMMARY:\n(no earlier beats)\nSTATE: unestablished\nRETRIEVED:\n(none yet)",
    `ROLL_RESULTS:\n${input.rollResults?.trim() || "none"}`,
    `ACTION:\n${input.action.trim()}`,
  ].join("\n");
}

export function sanitizePlayerText(text: string) {
  return text
    .replace(/\0/g, "")
    .replace(/\nACTION:\n/g, "\n")
    .replace(/\nROLL_RESULTS:\n/g, "\n")
    .replace(/\nSUMMARY:\n/g, "\n")
    .trim()
    .slice(0, 2000);
}

export type TurnPromptFields = {
  campaign: string;
  setting: string;
  premise: string;
  tone: string;
  location: string;
  time: string;
  threads: string;
  npcs: string;
  conditions: string;
  hpNote: string;
  summary: string;
  character: string;
  transcript: string;
  rollResults: string;
  action: string;
};

export function readTurnPrompt(prompt: string): TurnPromptFields {
  const actionMarker = "\nACTION:\n";
  const actionAt = prompt.lastIndexOf(actionMarker);
  const action = actionAt === -1 ? "" : prompt.slice(actionAt + actionMarker.length).trim();
  const head = actionAt === -1 ? prompt : prompt.slice(0, actionAt);
  const field = (key: string) => {
    const match = head.match(new RegExp(`^${key}:\\s*(.*)$`, "m"));
    return match?.[1]?.trim() ?? "";
  };
  const section = (key: string) => {
    const marker = `\n${key}:\n`;
    const start = head.indexOf(marker);
    if (start === -1) return "";
    const rest = head.slice(start + marker.length);
    const next = rest.search(/\n[A-Z_]+:\n/);
    return (next === -1 ? rest : rest.slice(0, next)).trim();
  };
  return {
    campaign: field("CAMPAIGN"),
    setting: field("SETTING"),
    premise: field("PREMISE"),
    tone: field("TONE"),
    location: field("LOCATION"),
    time: field("TIME"),
    threads: field("THREADS"),
    npcs: field("NPCS"),
    conditions: field("CONDITIONS"),
    hpNote: field("HP_NOTE"),
    summary: section("SUMMARY"),
    character: section("CHARACTER"),
    transcript: section("TRANSCRIPT"),
    rollResults: section("ROLL_RESULTS"),
    action,
  };
}
