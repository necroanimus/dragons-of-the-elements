import { modifierFor, type CharacterSheet, type RollRequest, type StatName } from "@/lib/types";

const PATTERNS: { re: RegExp; label: string; stat: StatName; dc: number; finesse?: boolean }[] = [
  {
    re: /\b(attack|strike|slash|stab|shoot|punch|grapple|smite|swing)\b/i,
    label: "Attack roll",
    stat: "strength",
    dc: 13,
    finesse: true,
  },
  { re: /\b(sneak|hide|stealth|slip past)\b/i, label: "Dexterity (stealth)", stat: "dexterity", dc: 14 },
  { re: /\b(persuade|convince|plead|inspire)\b/i, label: "Faith (persuasion)", stat: "faith", dc: 13 },
  { re: /\b(deceive|lie to|bluff)\b/i, label: "Faith (deception)", stat: "faith", dc: 14 },
  {
    re: /\b(cast|channel|invoke|jutsu|miracle|weave|unleash)\b/i,
    label: "Incantation",
    stat: "faith",
    dc: 12,
  },
  { re: /\b(climb|leap|dodge|balance|unlock|pick the lock)\b/i, label: "Dexterity", stat: "dexterity", dc: 13 },
  {
    re: /\b(search|notice|perceive|eavesdrop|look carefully|sense)\b/i,
    label: "Wisdom (perception)",
    stat: "wisdom",
    dc: 12,
  },
  { re: /\b(recall|remember|decipher|study the)\b/i, label: "Intelligence", stat: "intelligence", dc: 13 },
  { re: /\b(endure|resist|hold on|withstand)\b/i, label: "Constitution save", stat: "constitution", dc: 12 },
];

export function heuristicCheck(action: string, character: CharacterSheet | null): RollRequest | null {
  for (const pattern of PATTERNS) {
    if (!pattern.re.test(action)) continue;
    let stat = pattern.stat;
    if (pattern.finesse && character && character.dexterity > character.strength) {
      stat = "dexterity";
    }
    const score = character ? character[stat] : 10;
    return {
      label: pattern.label,
      modifier: modifierFor(score),
      dc: pattern.dc,
      mode: "normal",
    };
  }
  return null;
}
