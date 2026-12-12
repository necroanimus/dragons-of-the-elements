import { officialCampaigns } from "@/lib/catalog";
import type { DieRoll } from "@/lib/types";
import type { TurnPromptFields } from "@/lib/gm/prompt";

function nameFrom(character: string) {
  const match = character.match(/^Name:\s*(.+)$/m);
  const name = match?.[1]?.trim();
  if (!name || /^no character sheet/i.test(character)) return "";
  return name;
}

function focusFrom(character: string) {
  const match = character.match(/^Focus:\s*(.+)$/m);
  return match?.[1]?.trim() || "an unfocused Gift";
}

function conceptFrom(character: string) {
  const match = character.match(/^Concept:\s*(.+)$/m);
  return match?.[1]?.trim() || "";
}

export function inferLocation(setting: string, title: string) {
  const hay = `${title} ${setting}`;
  if (/harrowgate/i.test(hay)) return "Harrowgate, beside the garnet well";
  if (/throne of doom|14th dimension/i.test(hay)) return "the quartz field before the Throne of Doom";
  if (/abraham/i.test(hay)) return "the arena at Abraham's Palace";
  const sentence = setting.split(/(?<=\.)\s/)[0] || setting;
  return sentence.replace(/\.$/, "").slice(0, 90) || "an unnamed crossing of the Tree";
}

export function inferTime(setting: string, title: string, current: string) {
  if (current && current !== "unestablished") return current;
  const hay = `${title} ${setting}`;
  if (/harrowgate/i.test(hay)) return "a rainy night";
  if (/throne of doom|14th dimension/i.test(hay)) return "the hour of the argument";
  if (/abraham/i.test(hay)) return "late afternoon, before sunset";
  return "the present hour";
}

export function witnessFor(fields: TurnPromptFields) {
  if (fields.npcs && fields.npcs !== "none yet") return fields.npcs.split(";")[0].trim();
  const hay = `${fields.campaign} ${fields.setting}`;
  if (/abraham|asgard|palace/i.test(hay)) return "the tutor with empty hands";
  if (/doom|14th|narrative/i.test(hay)) return "the herald in the patched cloak";
  if (/harrowgate/i.test(hay)) return "the fisher who dropped the basket";
  if (/lantern/i.test(hay)) return "the lantern-keeper";
  if (/harbor|harbour|fisher/i.test(hay)) return "a fisher on the quay";
  return "a stranger who has been listening";
}

function emotionOf(action: string) {
  if (/\b(fake|pretend|force myself|i don't feel|dont feel|lie about feeling)\b/i.test(action)) return "false";
  if (/\b(honest|truly|grief|love|awe|fear|anger|joy|calm|longing|hope|sorrow|wonder|devotion)\b/i.test(action)) {
    return "clear";
  }
  return "unnamed";
}

function quoteAction(action: string) {
  const clean = action.replace(/\s+/g, " ").trim();
  return clean.length > 140 ? `${clean.slice(0, 137)}…` : clean;
}

export function composeOpening(fields: TurnPromptFields) {
  const official = officialCampaigns.find((campaign) => campaign.title === fields.campaign);
  const name = nameFrom(fields.character);
  const concept = conceptFrom(fields.character);
  if (official) {
    if (!name) return official.opening;
    return official.opening.replace(/^You are /m, `${name} is `).replace(/^You stand /m, `${name} stands `).replace(
      /^You arrive /m,
      `${name} arrives `,
    );
  }
  const who = name
    ? `${name}${concept ? `, ${concept},` : ""} arrives with ${focusFrom(fields.character)} awake`
    : "You arrive unnamed, the Gift just beginning to answer";
  const place = inferLocation(fields.setting, fields.campaign);
  return `${who} at ${place}.

${fields.premise || "The premise is still a door standing open."}

The telling here is ${fields.tone || "sincere"}. The place has already noticed you. It can bruise you, delay you, and change its mind about you. It will not throw you out of the story.`;
}

function travelTarget(action: string) {
  const match = action.match(
    /\b(?:go to|travel to|walk to|head to|enter|step into)\s+(.+?)(?:\s+and\b|[.,!\n]|$)/i,
  );
  return match?.[1]?.trim().replace(/[.]+$/, "") || "";
}

export function nextLocation(fields: TurnPromptFields) {
  const travel = travelTarget(fields.action);
  if (travel) return travel;
  if (fields.location && fields.location !== "unestablished") return fields.location;
  return inferLocation(fields.setting, fields.campaign);
}

function threadFrom(action: string, outcome: string) {
  const clipped = quoteAction(action);
  if (outcome === "failure" || outcome === "complication") return `Unsettled: ${clipped}`;
  if (outcome === "triumph") return `Answered loudly: ${clipped}`;
  return clipped;
}

export function nextThreads(existing: string, action: string, outcome: string) {
  const current = existing
    .split(";")
    .map((item) => item.trim())
    .filter((item) => item && item !== "none yet");
  return [...current, threadFrom(action, outcome)].slice(-4);
}

function outcomeOf(rollResults: string) {
  if (/triumph/i.test(rollResults)) return "triumph";
  if (/complication/i.test(rollResults)) return "complication";
  if (/failure/i.test(rollResults)) return "failure";
  if (/success/i.test(rollResults)) return "success";
  return "unopposed";
}

export function adjustedHp(character: string, rollResults: string) {
  const name = nameFrom(character);
  const match = character.match(/HP\s+(\d+)\s*\/\s*(\d+)/i);
  if (!name || !match) return "unchanged";
  let current = Number(match[1]);
  const max = Number(match[2]);
  const outcome = outcomeOf(rollResults);
  if (outcome === "failure" && /attack/i.test(rollResults)) current = Math.max(0, current - 2);
  else if (outcome === "complication") current = Math.max(0, current - 1);
  else if (/0 HP/i.test(character) || current <= 0) current = max;
  return `${name} ${current}/${max}`;
}

export function composeNarration(fields: TurnPromptFields) {
  const name = nameFrom(fields.character) || "You";
  const you = name === "You" ? "You" : name;
  const place = nextLocation(fields);
  const witness = witnessFor(fields);
  const focus = focusFrom(fields.character);
  const action = quoteAction(fields.action);
  const said = you === "You" ? "You" : you;

  if (fields.hpNote && fields.hpNote !== "none") {
    return `${said} goes down, and the world refuses the ending. Breath comes back in a rush that tastes like rain and hot metal. ${witness} is already there, a hand, a cloak, or a bowl of something warm, and the hurt stays as an echo instead of a grave.

${you === "You" ? "You are" : `${you} is`} back in ${place}, shaken, named, and still in the chronicle. The thing that dropped you has not left. It has only learned that deleting you is not one of the rules.`;
  }

  if (/^open the first scene/i.test(fields.action)) return composeOpening(fields);

  const outcome = fields.rollResults && fields.rollResults !== "none" ? outcomeOf(fields.rollResults) : "";

  if (outcome === "failure" || outcome === "complication") {
    return `The attempt does not hold. In ${place}, ${said} commits to “${action},” and the moment answers at a slant. ${
      outcome === "complication"
        ? "Something true and inconvenient comes loose: a tool slips, a name is heard by the wrong ears, a thread of your own intent sticks to the working."
        : `${witness} sees the miss. The opening you wanted is still there, only smaller, and it will cost a different approach.`
    }

Nothing about this removes ${you === "You" ? "you" : you} from the tale. The consequence stands in the scene, waiting to be used. ${focus} flickers, unsteady, and then stays lit.`;
  }

  if (outcome === "triumph" || outcome === "success") {
    const size =
      outcome === "triumph"
        ? "The world answers bigger than the ask, and the success arrives with a hook still attached."
        : "It works, cleanly enough to change the next moment.";
    return `${size} ${said} follows through on “${action}” in ${place}. ${witness} reacts as a person, not a prop: a step back, a laugh they did not plan, a hand that opens.

${focus} answers in kind. The result is real, and it leaves a thread you can pull. The scene stays open around the consequence.`;
  }

  if (/\b(say|ask|tell|speak|whisper|greet|call out|talk)\b/i.test(fields.action)) {
    return `${said} speaks, and the words land: “${action}.” ${witness} turns as if they had been waiting for a voice that meant it.

“Then say the next true thing,” they answer, “not the impressive one.” Around you, ${place} listens the way a room listens when a door is unlatched. They have not agreed. They have not refused. They are in the scene with you now.`;
  }

  if (/\b(sit|wait|watch|listen|rest|breathe|look)\b/i.test(fields.action)) {
    return `${said} goes still in ${place}. The quiet is not empty. A detail separates itself from the rest: a rhythm under the noise, a color that does not belong, a breath that is not the wind.

${witness} notices that you noticed, and does not pretend otherwise. ${focus} stays quiet, which is its own kind of information. The moment will keep, if you want it.`;
  }

  if (/\b(cast|channel|invoke|weave|miracle|unleash)\b/i.test(fields.action)) {
    const emotion = emotionOf(fields.action);
    const stability =
      emotion === "clear"
        ? "The feeling matches the intent, and the working comes out coherent."
        : emotion === "false"
          ? "The feeling is forced. The shape collapses into light and heat with no lasting body, and the air smells faintly of singed wool. It is an invitation to mean it, not a verdict."
          : "No feeling was named, so the working arrives half-shaped, bright and wobbly, real enough to matter and unstable at the edges.";
    return `${said} reaches for ${focus} to do this: “${action}.” ${stability}

In ${place}, ${witness} feels it happen. The cost is a little atherium and the honesty the next casting will ask for. The effect does not end the scene. It changes what the scene is willing to be.`;
  }

  return `${said} acts: “${action}.” ${place} takes the action seriously. Stone, weather, or witness shifts by a small exact amount, enough that the next person through will find the world different.

${witness} is part of that difference now. ${focus} stirs and does not object. There is no menu waiting under the moment, only the consequence, and room to answer it.`;
}

export function stateBlock(fields: TurnPromptFields, narration: string) {
  const opening = /^open the first scene/i.test(fields.action);
  const location = opening ? inferLocation(fields.setting, fields.campaign) : nextLocation(fields);
  const time = inferTime(fields.setting, fields.campaign, opening ? "" : fields.time);
  const outcome = fields.rollResults && fields.rollResults !== "none" ? outcomeOf(fields.rollResults) : "unopposed";
  const hp = adjustedHp(fields.character, fields.rollResults);
  const witness = witnessFor(fields);
  const npcs = opening || /\b(say|ask|tell|speak|whisper|greet|cast|attack|sneak)\b/i.test(fields.action)
    ? witness
    : fields.npcs === "none yet"
      ? "none"
      : fields.npcs;
  const threads = nextThreads(opening ? "" : fields.threads, opening ? fields.premise || fields.campaign : fields.action, outcome);
  const beat = narration.replace(/\s+/g, " ").trim().slice(0, 220);
  const conditions =
    outcome === "complication" ? "an echo is sticking" : fields.conditions === "none" ? "none" : fields.conditions || "none";
  return [
    "STATE",
    `location: ${location}`,
    `time: ${time}`,
    `hp: ${hp}`,
    `conditions: ${conditions}`,
    `npcs: ${npcs}`,
    `threads: ${threads.join("; ")}`,
    `beat: ${beat}`,
  ].join("\n");
}

export function fallbackFromRolls(action: string, rolls: DieRoll[]) {
  const summary = rolls.map((roll) => `${roll.label} ${roll.outcome}`).join(", ");
  return `The dice have spoken (${summary}), and the attempt “${quoteAction(action)}” leaves a mark the scene can live with. You are still here. The consequence is in front of you, and the chronicle stays open.`;
}
