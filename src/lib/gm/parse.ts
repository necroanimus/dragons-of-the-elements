import { clamp } from "@/lib/dice";
import type { StatePatch } from "@/lib/memory";
import type { RollMode, RollRequest } from "@/lib/types";

export type ParsedGm = {
  mode: "roll" | "narrate" | "unknown";
  checks: RollRequest[];
  narration: string;
  statePatch: StatePatch;
};

function parseMode(value: string): RollMode {
  const text = value.toLowerCase();
  if (text.includes("disadvantage")) return "disadvantage";
  if (text.includes("advantage")) return "advantage";
  return "normal";
}

export function parseChecks(block: string): RollRequest[] {
  const checks: RollRequest[] = [];
  for (const rawLine of block.split("\n")) {
    const line = rawLine.trim();
    if (!line || line === "ROLL" || !line.includes("|")) continue;
    const parts = line.replace(/^[-*]\s*/, "").split("|").map((part) => part.trim());
    if (parts.length < 2 || !parts[0]) continue;
    const modifier = clamp(Number.parseInt(parts[1].replace(/[^-0-9]/g, ""), 10) || 0, -10, 20);
    let dc: number | null = null;
    if (parts[2] && !/^(\?|none|n\/a|—|-)$/i.test(parts[2])) {
      const parsed = Number.parseInt(parts[2], 10);
      if (Number.isFinite(parsed)) dc = clamp(parsed, 5, 30);
    }
    checks.push({
      label: parts[0].slice(0, 80),
      modifier,
      dc,
      mode: parseMode(parts[3] || "normal"),
    });
  }
  return checks.slice(0, 3);
}

function listField(value: string) {
  if (!value || /^none\b/i.test(value)) return [];
  const parts = value.includes(";") ? value.split(";") : value.split(/,|\n/);
  return parts
    .map((item) => item.trim())
    .filter((item) => item && !/^none$/i.test(item))
    .slice(0, 6);
}

export function parseStateBlock(region: string): StatePatch {
  const get = (key: string) => {
    const match = region.match(new RegExp(`^${key}:\\s*(.+)$`, "im"));
    return match?.[1]?.trim() ?? "";
  };
  const patch: StatePatch = {};
  const location = get("location");
  const time = get("time");
  const hp = get("hp");
  const beat = get("beat");
  if (location && !/^unestablished$/i.test(location)) patch.location = location.slice(0, 160);
  if (time && !/^unestablished$/i.test(time)) patch.time = time.slice(0, 80);
  if (hp && !/^none\b|^unchanged\b/i.test(hp)) patch.hp = hp.slice(0, 120);
  const conditions = get("conditions");
  const npcs = get("npcs");
  const threads = get("threads");
  if (conditions) patch.conditions = listField(conditions);
  if (npcs) patch.npcs = listField(npcs);
  if (threads) patch.threads = listField(threads);
  if (beat) patch.beat = beat.slice(0, 280);
  return patch;
}

export function parseGmOutput(raw: string): ParsedGm {
  const text = raw.replace(/\r\n/g, "\n").trim();
  const rollIdx = text.search(/^ROLL\b/m);
  const narrateIdx = text.search(/^NARRATE\b/m);

  if (rollIdx !== -1 && (narrateIdx === -1 || rollIdx < narrateIdx)) {
    const block = text.slice(rollIdx).split(/^NARRATE\b/m)[0];
    const checks = parseChecks(block);
    if (checks.length) {
      return { mode: "roll", checks, narration: "", statePatch: {} };
    }
  }

  let narration = text;
  let stateRegion = "";
  if (narrateIdx !== -1) {
    const after = text.slice(narrateIdx).replace(/^NARRATE\b[^\n]*\n?/, "");
    const stateIdx = after.search(/^STATE\b/m);
    if (stateIdx !== -1) {
      narration = after.slice(0, stateIdx).trim();
      stateRegion = after.slice(stateIdx);
    } else {
      narration = after.trim();
    }
  } else {
    const stateIdx = text.search(/^STATE\b/m);
    if (stateIdx !== -1) {
      narration = text.slice(0, stateIdx).trim();
      stateRegion = text.slice(stateIdx);
    }
  }

  narration = narration.replace(/^NARRATE\b\s*/i, "").trim();
  return {
    mode: narration ? "narrate" : "unknown",
    checks: [],
    narration,
    statePatch: parseStateBlock(stateRegion),
  };
}
