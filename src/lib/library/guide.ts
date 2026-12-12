import { bm25 } from "@/lib/library/text";

export function suggestChoices(location: string, npcs: string[], pastChoices: string[]) {
  const place = location.trim();
  const scene = [
    place ? `Look around ${place}` : "Look around",
    npcs[0] ? `Speak with ${npcs[0]}` : "Speak with someone nearby",
    "Wait and listen",
    "Try a careful, honest approach",
  ];
  const remembered: string[] = [];
  for (const choice of pastChoices) {
    const text = choice.replace(/\s+/g, " ").trim();
    if (text.length < 8 || text.length > 140) continue;
    if (remembered.some((item) => item.toLowerCase() === text.toLowerCase())) continue;
    remembered.push(text);
    if (remembered.length === 2) break;
  }
  const choices: string[] = [];
  for (const item of [...remembered, ...scene]) {
    if (choices.length === 4) break;
    if (!choices.some((choice) => choice.toLowerCase() === item.toLowerCase())) choices.push(item);
  }
  return choices;
}

/** A local outcome for the no-model helper. It never ends the character or the chronicle. */
export function generousOutcome(action: string, location: string, matches: { body: string }[]) {
  const trimmed = action.replace(/\s+/g, " ").trim().slice(0, 180);
  const place = location.trim() || "this place";
  const echo = matches
    .map((match) => ({ match, score: bm25(trimmed, match.body) }))
    .sort((left, right) => right.score - left.score)[0];
  const remembered =
    echo && echo.score > 0
      ? `A remembered telling fits this moment: ${echo.match.body.replace(/\s+/g, " ").trim().slice(0, 180)} You take the kinder version of that path.`
      : `Nothing here is lost. ${place} makes room for what you tried.`;
  return `${remembered}\n\nYou commit to “${trimmed}.” The attempt holds. A small thing changes — a light, a word, an open way — and you are still in the story. You can try again, or try something else.`;
}
