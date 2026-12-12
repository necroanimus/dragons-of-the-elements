import { estimateTokens } from "@/lib/library/text";
import type { CharacterState } from "@/lib/types";

export const CONTEXT_TOKEN_BUDGET = 420;

export type ContextSnippet = {
  title: string;
  body: string;
  origin: string;
  kind: string;
};

function clip(text: string, maxChars: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trim()}…`;
}

/** A few hundred tokens: summary, character state, and the best retrieved notes. No transcript. */
export function buildCompactContext(input: {
  summary: string;
  state: CharacterState;
  snippets: ContextSnippet[];
  styleLine?: string;
}) {
  const stateLine = [
    input.state.location && `place ${input.state.location}`,
    input.state.time && `time ${input.state.time}`,
    input.state.hp && `hp ${input.state.hp}`,
    input.state.threads.length && `threads ${input.state.threads.slice(0, 3).join("; ")}`,
    input.state.npcs.length && `present ${input.state.npcs.slice(0, 3).join(", ")}`,
    input.state.conditions.length && `conditions ${input.state.conditions.slice(0, 3).join(", ")}`,
  ]
    .filter(Boolean)
    .join(". ");

  let summaryBudget = 700;
  let snippetBudget = 220;
  let chosen = input.snippets.slice(0, 4);
  let text = "";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const notes = chosen.length
      ? chosen
          .map((snippet) => `- [${snippet.origin} · ${snippet.kind}] ${snippet.title ? `${snippet.title}: ` : ""}${clip(snippet.body, snippetBudget)}`)
          .join("\n")
      : "(none yet)";
    const style = input.styleLine ? `STYLE: ${clip(input.styleLine, 180)}` : "";
    text = [style, `SUMMARY:`, clip(input.summary || "(no earlier beats)", summaryBudget), `STATE: ${stateLine || "unestablished"}`, `RETRIEVED:`, notes]
      .filter(Boolean)
      .join("\n");
    if (estimateTokens(text) <= CONTEXT_TOKEN_BUDGET) break;
    summaryBudget = Math.max(180, Math.floor(summaryBudget * 0.7));
    snippetBudget = Math.max(80, Math.floor(snippetBudget * 0.7));
    if (chosen.length > 2) chosen = chosen.slice(0, chosen.length - 1);
  }
  return { text, tokenEstimate: estimateTokens(text) };
}
