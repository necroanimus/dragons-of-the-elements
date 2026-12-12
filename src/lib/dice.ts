import { randomInt } from "node:crypto";
import type { DieRoll, RollRequest } from "@/lib/types";

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function rollDie(sides: number, rng?: () => number) {
  if (rng) return 1 + Math.floor(rng() * sides);
  return 1 + randomInt(0, sides);
}

export function rollD20(request: RollRequest, rng?: () => number): DieRoll {
  const mode = request.mode;
  const first = rollDie(20, rng);
  const rolls = [first];
  let kept = first;
  if (mode !== "normal") {
    const second = rollDie(20, rng);
    rolls.push(second);
    kept = mode === "advantage" ? Math.max(first, second) : Math.min(first, second);
  }
  const modifier = clamp(Math.trunc(request.modifier) || 0, -10, 20);
  const total = kept + modifier;
  const dc =
    request.dc == null || !Number.isFinite(request.dc) ? null : clamp(Math.trunc(request.dc), 5, 30);
  const natural = kept === 20 ? "crit" : kept === 1 ? "fumble" : "none";
  let outcome: DieRoll["outcome"] = "unopposed";
  if (natural === "crit") outcome = "triumph";
  else if (natural === "fumble") outcome = "complication";
  else if (dc != null) outcome = total >= dc ? "success" : "failure";
  return {
    label: request.label.slice(0, 80),
    faces: 20,
    rolls,
    kept,
    modifier,
    total,
    dc,
    mode,
    natural,
    outcome,
  };
}

export function formatRoll(roll: DieRoll) {
  const rolled = roll.rolls.join(" and ");
  const sign = roll.modifier >= 0 ? `+${roll.modifier}` : `${roll.modifier}`;
  const dc = roll.dc == null ? "no DC" : `DC ${roll.dc}`;
  const mode = roll.mode === "normal" ? "" : `, ${roll.mode}`;
  return `${roll.label}: d20 ${rolled}, kept ${roll.kept} ${sign} = ${roll.total} vs ${dc}, ${roll.outcome}${mode}`;
}

export function formatRollResults(rolls: DieRoll[]) {
  return rolls.map(formatRoll).join("\n");
}
