import { heuristicCheck } from "@/lib/checks";
import type { CharacterSheet } from "@/lib/types";
import type { LlmProvider } from "@/lib/gm/llm";
import { readTurnPrompt } from "@/lib/gm/prompt";
import { composeNarration, stateBlock } from "@/lib/gm/scene";
import type { ChatMessage } from "@/lib/types";

function sheetFromBlock(block: string): CharacterSheet | null {
  const name = block.match(/^Name:\s*(.+)$/m)?.[1]?.trim();
  if (!name) return null;
  const score = (label: string) => {
    const match = block.match(new RegExp(`${label}\\s+(\\d+)`));
    return match ? Number(match[1]) : 10;
  };
  return {
    name,
    concept: "",
    focus: "",
    level: 1,
    hp: 12,
    maxHp: 12,
    ac: 12,
    strength: score("Strength"),
    dexterity: score("Dexterity"),
    constitution: score("Constitution"),
    faith: score("Faith"),
    wisdom: score("Wisdom"),
    incandescence: score("Incandescence"),
    intelligence: score("Intelligence"),
    soulMatrix: score("Soul Matrix"),
    atherium: score("Atherium"),
  };
}

export class MockProvider implements LlmProvider {
  id = "mock" as const;
  readonly label: string;

  constructor(public readonly reason: string) {
    this.label = `Mock GM (${reason})`;
  }

  async complete(messages: ChatMessage[]) {
    const system = messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n");
    const user = [...messages].reverse().find((message) => message.role === "user")?.content ?? "";
    if (system.includes("Compress the campaign memory")) {
      const beats = user
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.startsWith("•"))
        .slice(-8);
      return ["Earlier beats have folded into the living situation.", ...beats].join("\n");
    }
    const fields = readTurnPrompt(user);
    const hasRolls = Boolean(fields.rollResults && fields.rollResults !== "none");
    const opening = /^open the first scene/i.test(fields.action);
    if (!opening && !hasRolls) {
      const check = heuristicCheck(fields.action, sheetFromBlock(fields.character));
      if (check) {
        return `ROLL\n- ${check.label} | ${check.modifier} | ${check.dc ?? "?"} | ${check.mode}`;
      }
    }
    const narration = composeNarration(fields);
    return `NARRATE\n${narration}\n\n${stateBlock(fields, narration)}`;
  }
}
