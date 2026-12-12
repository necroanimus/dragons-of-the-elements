import type { CharacterState } from "@/lib/types";

export type StatePatch = Partial<CharacterState>;

export function appendBeat(summary: string, beat: string) {
  const clean = beat.replace(/\s+/g, " ").trim();
  if (!clean) return summary.trim();
  const line = `• ${clean}`;
  const next = summary.trim() ? `${summary.trim()}\n${line}` : line;
  const lines = next.split("\n").filter((item) => item.trim());
  if (lines.length <= 12 && next.length <= 1800) return next;
  const kept = lines.filter((item) => item.startsWith("•")).slice(-8);
  return `Earlier beats have folded into the living situation.\n${kept.join("\n")}`;
}

export function mergeState(previous: CharacterState, patch: StatePatch): CharacterState {
  return {
    location: patch.location ?? previous.location,
    time: patch.time ?? previous.time,
    hp: patch.hp ?? previous.hp,
    conditions: patch.conditions ?? previous.conditions,
    npcs: patch.npcs ?? previous.npcs,
    threads: patch.threads ?? previous.threads,
    beat: patch.beat ?? previous.beat,
  };
}

export function parseHpFor(name: string, hpLine: string): { current: number; max: number } | null {
  if (!name.trim() || !hpLine.trim()) return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = hpLine.match(new RegExp(`${escaped}\\s*:?\\s*(\\d+)\\s*/\\s*(\\d+)`, "i"));
  if (!match) return null;
  const current = Number(match[1]);
  const max = Number(match[2]);
  if (!Number.isFinite(current) || !Number.isFinite(max) || max < 1) return null;
  return { current: Math.min(current, max), max };
}
