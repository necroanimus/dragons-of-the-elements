import { heuristicCheck } from "@/lib/checks";
import { formatRollResults, rollD20 } from "@/lib/dice";
import { gameKnowledge } from "@/lib/gm/knowledge";
import type { LlmProvider, ProviderId } from "@/lib/gm/llm";
import { parseGmOutput } from "@/lib/gm/parse";
import { buildSystemPrompt, buildTurnPrompt, sanitizePlayerText, type PromptCampaign } from "@/lib/gm/prompt";
import { completeWithChain, describeVoice } from "@/lib/gm/provider";
import { fallbackFromRolls } from "@/lib/gm/scene";
import { styleContextLine, type CampaignStyle } from "@/lib/campaign-style";
import { buildCompactContext, type ContextSnippet } from "@/lib/library/context";
import { estimateTokens } from "@/lib/library/text";
import { appendBeat, mergeState, parseHpFor, type StatePatch } from "@/lib/memory";
import {
  emptyState,
  firstSentence,
  type CharacterSheet,
  type CharacterState,
  type DieRoll,
} from "@/lib/types";

export type TurnMessage = {
  role: "user" | "assistant" | "dice" | "system";
  content: string;
  meta: Record<string, unknown>;
};

export type TurnCampaign = PromptCampaign & {
  summary: string;
  characterState: CharacterState;
};

type Voice = { providerId: ProviderId; providerLabel: string; mockedBecause: string | null };

function voiceOf(provider: LlmProvider, mockedBecause?: string): Voice {
  const described = describeVoice(provider, mockedBecause);
  return { ...described, mockedBecause: mockedBecause ?? null };
}

function combineVoice(first: Voice, second: Voice): Voice {
  if (first.providerId === "mock") return first;
  if (second.providerId === "mock") return second;
  return second;
}

async function narrate(input: {
  chain: LlmProvider[];
  system: string;
  campaign: TurnCampaign;
  character: CharacterSheet | null;
  snippets: ContextSnippet[];
  action: string;
  rollResults: string | null;
  temperature: number;
}) {
  const style: CampaignStyle = {
    campaignType: input.campaign.campaignType === "unlimited" ? "unlimited" : "dote",
    universe: input.campaign.universe ?? "",
    rulesStyle: input.campaign.rulesStyle === "narrative" || input.campaign.rulesStyle === "custom" ? input.campaign.rulesStyle : "dnd",
    rulesCustom: input.campaign.rulesCustom ?? "",
  };
  const context = buildCompactContext({
    summary: input.campaign.summary,
    state: input.campaign.characterState,
    snippets: input.snippets,
    styleLine: styleContextLine(style),
  });
  const prompt = buildTurnPrompt({
    campaign: input.campaign,
    character: input.character,
    state: input.campaign.characterState,
    summary: input.campaign.summary,
    retrieved: context.text,
    action: input.action,
    rollResults: input.rollResults,
  });
  const callTokens = estimateTokens(input.system) + estimateTokens(prompt);
  console.info(`[gm] call tokens≈${callTokens} context≈${context.tokenEstimate} snippets=${input.snippets.length}`);
  const completion = await completeWithChain(
    input.chain,
    [
      { role: "system", content: input.system },
      { role: "user", content: prompt },
    ],
    { temperature: input.temperature, maxTokens: 700 },
  );
  return { ...completion, prompt, tokenEstimate: context.tokenEstimate };
}

function usableNarration(text: string) {
  const cleaned = text.trim();
  if (cleaned.length < 40) return "";
  return cleaned.slice(0, 8000);
}

async function compressSummary(chain: LlmProvider[], summary: string) {
  try {
    const completion = await completeWithChain(
      chain,
      [
        {
          role: "system",
          content:
            "Compress the campaign memory into at most 8 factual bullet lines starting with •. Keep names, places, and unresolved threads. No narration.",
        },
        { role: "user", content: summary },
      ],
      { temperature: 0.2, maxTokens: 300 },
    );
    const text = completion.text.trim();
    if (!text || text.length > 2000 || /^ROLL\b/m.test(text) || /^NARRATE\b/m.test(text)) return null;
    return text;
  } catch {
    return null;
  }
}

export async function resolvePlayerTurn(input: {
  chain: LlmProvider[];
  campaign: TurnCampaign;
  character: CharacterSheet | null;
  snippets?: ContextSnippet[];
  playerText: string;
  rng?: () => number;
}): Promise<{
  messages: TurnMessage[];
  summary: string;
  characterState: CharacterState;
  hpUpdate: { current: number; max: number } | null;
  tokenEstimate: number;
}> {
  const action = sanitizePlayerText(input.playerText);
  const system = buildSystemPrompt(input.campaign, gameKnowledge());
  const snippets = input.snippets ?? [];
  const first = await narrate({
    chain: input.chain,
    system,
    campaign: input.campaign,
    character: input.character,
    snippets,
    action,
    rollResults: null,
    temperature: 0.85,
  });
  let parsed = parseGmOutput(first.text);
  let rolls: DieRoll[] = [];
  let voice = voiceOf(first.provider, first.mockedBecause);
  const heuristic = heuristicCheck(action, input.character);
  const modelWantsRoll = parsed.mode === "roll" && parsed.checks.length > 0;

  if (modelWantsRoll || heuristic) {
    const checks = modelWantsRoll ? parsed.checks : heuristic ? [heuristic] : [];
    rolls = checks.map((check) => rollD20(check, input.rng));
    const second = await narrate({
      chain: input.chain,
      system,
      campaign: input.campaign,
      character: input.character,
      snippets,
      action,
      rollResults: formatRollResults(rolls),
      temperature: 0.85,
    });
    voice = combineVoice(voice, voiceOf(second.provider, second.mockedBecause));
    parsed = parseGmOutput(second.text);
  }

  let narration = parsed.mode === "narrate" ? usableNarration(parsed.narration) : "";
  if (!narration) narration = fallbackFromRolls(action, rolls);
  const patch: StatePatch = parsed.statePatch;
  const state = mergeState(input.campaign.characterState, patch);
  if (!state.location) state.location = input.campaign.characterState.location;
  const beat = patch.beat || firstSentence(narration);
  state.beat = beat;
  let summary = appendBeat(input.campaign.summary, beat);
  if (summary.length > 1600) {
    const compressed = await compressSummary(input.chain, summary);
    if (compressed) summary = compressed;
  }
  const hpUpdate = input.character ? parseHpFor(input.character.name, state.hp) : null;

  const messages: TurnMessage[] = [
    { role: "user", content: action, meta: { characterName: input.character?.name ?? null } },
  ];
  if (rolls.length) {
    messages.push({ role: "dice", content: formatRollResults(rolls), meta: { rolls } });
  }
  messages.push({ role: "assistant", content: narration, meta: { ...voice, tokenEstimate: first.tokenEstimate } });
  return { messages, summary, characterState: state, hpUpdate, tokenEstimate: first.tokenEstimate };
}

export async function resolveOpening(input: {
  chain: LlmProvider[];
  campaign: TurnCampaign;
}): Promise<{ narration: string; summary: string; characterState: CharacterState; meta: Voice }> {
  const system = buildSystemPrompt(input.campaign, gameKnowledge());
  const action = "Open the first scene of this chronicle. Do not request a roll. Put the player in a specific place.";
  const completion = await narrate({
    chain: input.chain,
    system,
    campaign: { ...input.campaign, summary: "", characterState: emptyState() },
    character: null,
    snippets: [],
    action,
    rollResults: null,
    temperature: 0.8,
  });
  const parsed = parseGmOutput(completion.text);
  let narration = parsed.mode === "narrate" ? usableNarration(parsed.narration) : "";
  if (!narration) {
    narration = input.campaign.opening.trim() || "The chronicle opens, and the world makes room for you. You are still here.";
  }
  const state = mergeState(emptyState(), parsed.statePatch);
  const beat = parsed.statePatch.beat || firstSentence(narration);
  state.beat = beat;
  return {
    narration,
    summary: appendBeat("", beat),
    characterState: state,
    meta: voiceOf(completion.provider, completion.mockedBecause),
  };
}
