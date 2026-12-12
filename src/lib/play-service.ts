import type { Character } from "@prisma/client";
import { prisma } from "@/lib/db";
import { generousOutcome, suggestChoices } from "@/lib/library/guide";
import {
  addLibraryEntries,
  libraryVisibility,
  retrieveSnippets,
  upsertChronicleMemory,
} from "@/lib/library/store";
import { normalizeCampaignStyle } from "@/lib/campaign-style";
import { accentFor } from "@/lib/catalog";
import { providerChain } from "@/lib/gm/provider";
import { resolveOpening, resolvePlayerTurn, type TurnCampaign } from "@/lib/gm/turn";
import { appendBeat } from "@/lib/memory";
import { firstSentence, emptyState, parseCharacterState, safeJson, type CharacterSheet, type CharacterState, type ClientMessage } from "@/lib/types";
import type { campaignSchema } from "@/lib/validators";
import type { z } from "zod";

export function presentMessage(message: {
  id: string;
  role: string;
  content: string;
  meta: string;
  createdAt: Date;
}): ClientMessage {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    meta: safeJson<Record<string, unknown>>(message.meta, {}),
    createdAt: message.createdAt.toISOString(),
  };
}

export function toSheet(character: Character): CharacterSheet {
  return {
    name: character.name,
    concept: character.concept,
    focus: character.focus,
    level: character.level,
    hp: character.hp,
    maxHp: character.maxHp,
    ac: character.ac,
    strength: character.strength,
    dexterity: character.dexterity,
    constitution: character.constitution,
    faith: character.faith,
    wisdom: character.wisdom,
    incandescence: character.incandescence,
    intelligence: character.intelligence,
    soulMatrix: character.soulMatrix,
    atherium: character.atherium,
  };
}

function providers() {
  return { chain: providerChain() };
}

function toTurnCampaign(campaign: {
  title: string;
  setting: string;
  premise: string;
  tone: string;
  gmInstruction: string;
  opening: string;
  summary: string;
  characterState: string;
  campaignType?: string;
  universe?: string;
  rulesStyle?: string;
  rulesCustom?: string;
}): TurnCampaign {
  const style = normalizeCampaignStyle(campaign);
  const value = style.ok ? style.value : { campaignType: "dote" as const, universe: "", rulesStyle: "dnd" as const, rulesCustom: "" };
  return {
    title: campaign.title,
    setting: campaign.setting,
    premise: campaign.premise,
    tone: campaign.tone,
    gmInstruction: campaign.gmInstruction,
    opening: campaign.opening,
    summary: campaign.summary,
    characterState: parseCharacterState(campaign.characterState),
    ...value,
  };
}

export async function getOwnedPlay(userId: string, campaignId: string) {
  return prisma.campaign.findFirst({
    where: { id: campaignId, ownerId: userId, kind: "play" },
  });
}

export async function createCampaign(userId: string, input: z.infer<typeof campaignSchema>) {
  let fields: {
    title: string;
    setting: string;
    premise: string;
    tone: string;
    gmInstruction: string;
    opening: string;
    sourceId: string | null;
    visibility: string;
    campaignType: string;
    universe: string;
    rulesStyle: string;
    rulesCustom: string;
  };
  if (input.templateId) {
    const source = await prisma.campaign.findFirst({
      where: {
        id: input.templateId,
        OR: [{ kind: "template" }, { kind: "play", visibility: "public" }],
      },
    });
    if (!source) return { ok: false as const, status: 404, error: "That tale is not available." };
    fields = {
      title: source.title,
      setting: source.setting,
      premise: source.premise,
      tone: source.tone,
      gmInstruction: source.gmInstruction,
      opening: source.opening,
      sourceId: source.id,
      visibility: "private",
      campaignType: source.campaignType,
      universe: source.universe,
      rulesStyle: source.rulesStyle,
      rulesCustom: source.rulesCustom,
    };
  } else {
    if (!input.title || !input.setting || !input.premise || !input.tone) {
      return { ok: false as const, status: 400, error: "A chronicle needs a title, setting, premise, and tone." };
    }
    const style = normalizeCampaignStyle(input);
    if (!style.ok) return { ok: false as const, status: 400, error: style.error };
    fields = {
      title: input.title,
      setting: input.setting,
      premise: input.premise,
      tone: input.tone,
      gmInstruction: input.gmInstruction ?? "",
      opening: "",
      sourceId: null,
      visibility: input.visibility ?? "private",
      ...style.value,
    };
  }

  const created = await prisma.campaign.create({
    data: {
      ownerId: userId,
      kind: "play",
      ...fields,
      summary: "",
      characterState: JSON.stringify(emptyState()),
    },
  });

  const { chain } = providers();
  const opening = await resolveOpening({ chain, campaign: toTurnCampaign(created) });

  await prisma.$transaction([
    prisma.message.create({
      data: {
        campaignId: created.id,
        role: "assistant",
        content: opening.narration,
        meta: JSON.stringify(opening.meta),
      },
    }),
    prisma.campaign.update({
      where: { id: created.id },
      data: {
        summary: opening.summary,
        characterState: JSON.stringify(opening.characterState),
      },
    }),
    prisma.feedEvent.create({
      data: {
        userId,
        campaignId: created.id,
        kind: "campaign_created",
        title: created.title,
        body: `Opened “${created.title}.” ${firstSentence(opening.narration)}`.slice(0, 500),
      },
    }),
  ]);

  const visibility = libraryVisibility(created.visibility);
  await addLibraryEntries([
    {
      userId,
      campaignId: created.id,
      kind: "adventure",
      visibility,
      title: created.title,
      body: `${created.premise}\n\n${opening.narration}`.slice(0, 4000),
    },
  ]).catch(() => undefined);
  await upsertChronicleMemory({
    userId,
    campaignId: created.id,
    visibility,
    title: created.title,
    summary: opening.summary,
    stateText: opening.narration.slice(0, 500),
  }).catch(() => undefined);

  return { ok: true as const, campaignId: created.id };
}

export async function sceneChoices(campaignId: string, state: CharacterState) {
  const snippets = await retrieveSnippets(campaignId, `${state.location} ${state.threads.join(" ")} ${state.npcs.join(" ")}`, 6).catch(
    () => [],
  );
  const past = snippets.filter((snippet) => snippet.kind === "choice" || snippet.kind === "dialogue").map((snippet) => snippet.body);
  return suggestChoices(state.location, state.npcs, past);
}

async function rememberTurn(input: {
  userId: string;
  campaign: { id: string; title: string; visibility: string };
  action: string;
  narration: string;
  summary: string;
  state: CharacterState;
}) {
  const visibility = libraryVisibility(input.campaign.visibility);
  await addLibraryEntries([
    {
      userId: input.userId,
      campaignId: input.campaign.id,
      kind: "choice",
      visibility,
      title: input.campaign.title,
      body: input.action,
    },
    {
      userId: input.userId,
      campaignId: input.campaign.id,
      kind: "dialogue",
      visibility,
      title: input.campaign.title,
      body: input.narration,
    },
  ]).catch(() => undefined);
  await upsertChronicleMemory({
    userId: input.userId,
    campaignId: input.campaign.id,
    visibility,
    title: input.campaign.title,
    summary: input.summary,
    stateText: [input.state.location, input.state.time, input.state.hp, input.state.threads.join("; ")].filter(Boolean).join(". "),
  }).catch(() => undefined);
}

export async function appendTurn(userId: string, campaignId: string, content: string) {
  const campaign = await getOwnedPlay(userId, campaignId);
  if (!campaign) return { ok: false as const, status: 404, error: "That chronicle is not yours." };
  const character = await prisma.character.findUnique({
    where: { userId_campaignId: { userId, campaignId } },
  });
  const { chain } = providers();
  const turnCampaign = toTurnCampaign(campaign);
  const snippets = await retrieveSnippets(
    campaignId,
    `${content} ${turnCampaign.characterState.location} ${turnCampaign.characterState.threads.join(" ")}`,
    4,
  ).catch(() => []);
  const result = await resolvePlayerTurn({
    chain,
    campaign: turnCampaign,
    character: character ? toSheet(character) : null,
    snippets: snippets.map((snippet) => ({
      title: snippet.campaignTitle,
      body: snippet.body,
      origin: snippet.origin,
      kind: snippet.kind,
    })),
    playerText: content,
  });

  const saved = await prisma.$transaction(async (tx) => {
    const messages = [];
    for (const message of result.messages) {
      messages.push(
        await tx.message.create({
          data: {
            campaignId,
            role: message.role,
            content: message.content,
            meta: JSON.stringify(message.meta),
          },
        }),
      );
    }
    await tx.campaign.update({
      where: { id: campaignId },
      data: {
        summary: result.summary,
        characterState: JSON.stringify(result.characterState),
      },
    });
    if (character && result.hpUpdate) {
      await tx.character.update({
        where: { id: character.id },
        data: { hp: result.hpUpdate.current, maxHp: result.hpUpdate.max },
      });
    }
    const playerLine = result.messages.find((message) => message.role === "user")?.content ?? content;
    const gmLine = result.messages.find((message) => message.role === "assistant")?.content ?? "";
    await tx.feedEvent.create({
      data: {
        userId,
        campaignId,
        characterId: character?.id,
        kind: "scene",
        title: campaign.title,
        body: `${playerLine.slice(0, 180)} — ${firstSentence(gmLine)}`.slice(0, 500),
      },
    });
    return messages;
  });

  const playerLine = result.messages.find((message) => message.role === "user")?.content ?? content;
  const gmLine = result.messages.find((message) => message.role === "assistant")?.content ?? "";
  await rememberTurn({
    userId,
    campaign,
    action: playerLine,
    narration: gmLine,
    summary: result.summary,
    state: result.characterState,
  });
  const choices = await sceneChoices(campaignId, result.characterState).catch(() => []);

  return {
    ok: true as const,
    messages: saved.map(presentMessage),
    summary: result.summary,
    characterState: result.characterState,
    hp: result.hpUpdate,
    tokenEstimate: result.tokenEstimate,
    choices,
  };
}

export async function appendLocalTurn(
  userId: string,
  campaignId: string,
  content: string,
  narration: string,
  providerLabel: string,
) {
  const campaign = await getOwnedPlay(userId, campaignId);
  if (!campaign) return { ok: false as const, status: 404, error: "That chronicle is not yours." };
  const state = parseCharacterState(campaign.characterState);
  const summary = appendBeat(campaign.summary, firstSentence(narration));
  const providerId = providerLabel.startsWith("Guide") ? "guide" : "personal";
  const messages = [
    { role: "user", content, meta: { characterName: null as string | null } },
    { role: "assistant", content: narration, meta: { providerId, providerLabel } },
  ];
  const saved = await prisma.$transaction(async (tx) => {
    const created = [];
    for (const message of messages) {
      created.push(
        await tx.message.create({
          data: { campaignId, role: message.role, content: message.content, meta: JSON.stringify(message.meta) },
        }),
      );
    }
    await tx.campaign.update({
      where: { id: campaignId },
      data: { summary, characterState: JSON.stringify(state) },
    });
    await tx.feedEvent.create({
      data: {
        userId,
        campaignId,
        kind: "scene",
        title: campaign.title,
        body: `${content.slice(0, 180)} — ${firstSentence(narration)}`.slice(0, 500),
      },
    });
    return created;
  });
  await rememberTurn({ userId, campaign, action: content, narration, summary, state });
  const choices = await sceneChoices(campaignId, state).catch(() => []);
  return {
    ok: true as const,
    messages: saved.map(presentMessage),
    summary,
    characterState: state,
    hp: null,
    tokenEstimate: 0,
    choices,
  };
}

export async function appendGuideTurn(userId: string, campaignId: string, content: string) {
  const campaign = await getOwnedPlay(userId, campaignId);
  if (!campaign) return { ok: false as const, status: 404, error: "That chronicle is not yours." };
  const state = parseCharacterState(campaign.characterState);
  const snippets = await retrieveSnippets(campaignId, content, 4).catch(() => []);
  const narration = generousOutcome(content, state.location, snippets);
  return appendLocalTurn(userId, campaignId, content, narration, "Guide · no model");
}

export function voiceStatus() {
  const chain = providerChain();
  const live = chain.filter((provider) => provider.id !== "mock");
  if (!live.length) {
    const mock = chain[chain.length - 1];
    return { id: "mock" as const, label: mock?.label ?? "Mock GM" };
  }
  return { id: live[0].id, label: live.map((provider) => provider.label).join(" → ") };
}

export function cardAccent(title: string, slug?: string | null) {
  return accentFor(title, slug);
}
