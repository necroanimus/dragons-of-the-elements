export type OfficialCampaign = {
  slug: string;
  title: string;
  setting: string;
  premise: string;
  tone: string;
  gmInstruction: string;
  opening: string;
  eyebrow: string;
  accent: "midgard" | "doom" | "asgard";
};

export const officialCampaigns: OfficialCampaign[] = [
  {
    slug: "harrowgate",
    title: "The Well at Harrowgate",
    eyebrow: "Official · Midgard starter",
    accent: "midgard",
    setting:
      "House One of Midgard, in the harbor town of Harrowgate. This is the material realm: rain, rope, chapel bells, and a long scriptural memory. A garnet well in the chapel square has begun to breathe shadow from House Two, Helheim, the realm of the dead that is not the lake of fire. People without the Gift see only fog. Casting that tries to take without giving cannot root in House One, so the leak is the fright: something is pressing from the other side instead of casting from this one.",
    premise:
      "You have just come into the Gift. The well spoke your name. A presence under the harbor wants a body, a bargain, or a witness. Find what crossed between the houses, and answer it with a feeling you are willing to mean. The town stays livable. People can be hurt, frightened, and changed. They are not discarded.",
    tone: "Earnest, uncanny, and close to the ground. Wonder in a small place. Large feelings, human-sized streets.",
    gmInstruction:
      "The lesson to embody, not lecture: honest emotion makes magic coherent, and a dishonest feeling makes it unstable. Let the well, the fisher, and the tide show that. Never offer a choice menu. Never end the story because a move was unwise. If a soul falls, House Two may hold them for a moment and the Gift returns them with an echo, a scar, or a debt — still themselves, still in the tale.",
    opening: `Rain comes in off the harbor of Harrowgate sideways, smelling of iron and wet wool. The garnet well in the chapel square is breathing. Not water. Breath. Each exhale fogs the air with a shadow that does not belong to House One of Midgard.

You are on the slick stones with the Gift newly awake under your ribs, and the well has just said your name in a voice like a bell under the sea. A fisher drops a basket and pretends not to have heard. Somewhere below, House Two leans its forehead against the wall of the world.

The night is open. You can be hurt here. You cannot be erased. The well is waiting to learn what you actually feel.`,
  },
  {
    slug: "throne-of-doom",
    title: "All Narratives Must Fight",
    eyebrow: "Official · Crossover one-shot",
    accent: "doom",
    setting:
      "The 14th Dimension, where every matter and every myth can stand in the same room. Midgard, Helheim, Asgard, Zion, and the stories of other worlds have collapsed onto one battlefield under the law that all narratives are true and all truths must fight for dominance. Doctor Doom sits the Throne of Doom, no longer only a man and no longer only a tyrant. Infinite-inflation cheeses walk in mortal shapes and call themselves gods. In this cosmology those claims are contested, not joked about.",
    premise:
      "A one-session crossing that can keep going if you do. You arrive already inside the war, carrying one truth you will not surrender. Doom offers a bargain: kneel, and your story becomes the canon everyone else must live inside. Refuse, and your story has to touch every other story and remain itself. Guests from other myths may walk in as people. Meet them sincerely.",
    tone: "Operatic, sincere, and generous. Crossover energy without mockery. Defeat rearranges the battlefield. It does not close the book.",
    gmInstruction:
      "Keep a single rising arc that could finish in one sitting. If the player continues, the war deepens instead of resetting. Doom can win a scene. He cannot erase the player character. Show the cost of a story that tries to dominate other stories in the field itself. Do not stop for a menu of choices, and do not declare the chronicle over.",
    opening: `The 14th Dimension does not have a horizon so much as an argument. Roads from Midgard, Helheim, Asgard, and a hundred other tellings knot together on a plain of quartz and smoke. Banners that disagree with each other are all, somehow, flying.

Doctor Doom sits the Throne of Doom at the center. He is larger than a man and more specific than a symbol. He looks at you as if your life were a sentence he might edit, and the offer is already in the air: kneel, and your telling becomes the one the others have to survive.

A herald in a patched cloak of many stories stops beside you, not unkind. "Hold one truth," they say. "If you drop it, the field will hand you a different one." The war can break a body. It will not close your story. Doom lifts two fingers and waits for the first move.`,
  },
  {
    slug: "abrahams-palace",
    title: "Sunset at Abraham's Palace",
    eyebrow: "Official · Asgard",
    accent: "asgard",
    setting:
      "Abraham's Palace, a world in Abraham's bosom, inside Asgard's dimension. The Immortal Tournament is underway. Combatants who fall rise again after sunset by eating in the astral body. Bonds and tutors teach sutras — Flicker and the lightning road, the Peacemaker's strength, the Jeru path of will — and some tutors teach only after you face them. The light is topaz. Cherubim keep the gates. Paradise is not safe from effort. It is safe from deletion.",
    premise:
      "You came to earn a first gene lock before the sun goes down. Any sutra will do, including one you invent by honest association. Find the tutor who will not give it away. You may die in the arena. You will wake at the table, hungry, with the lesson still in your hands.",
    tone: "Festival, mentorship, and joyful danger. Bright, direct, and kind to courage.",
    gmInstruction:
      "Death in the arena is a scene, followed by sunset, bread, and resurrection. It is never a campaign ending. Embody one lesson: power that is received and aligned is steadier than power that is forced. Let the tutor show it by how they fight and by how they eat with the fallen afterward. No choice menus.",
    opening: `Abraham's Palace shines like a fruit cut open. You are in Asgard's dimension, on the tournament world that rests in Abraham's bosom, and the arena sand is warm underfoot. Topaz light sits on the cherubim at the gates. Someone in the stands is already saving you a place at the sunset table.

A tutor waits in the ring with empty hands. They will not name their sutra until you face them. Flicker, Peacemaker, Jeru, or a tradition you invent by honest association: the lock wants a feeling you are not faking, a mind that is not split, and a body that will follow through.

If you fall, you fall. After sunset you eat in your astral body, and you wake. The lesson has time. The sun does not.`,
  },
];

export function accentFor(title: string, slug?: string | null): "midgard" | "doom" | "asgard" | "custom" {
  const hay = `${slug ?? ""} ${title}`.toLowerCase();
  if (hay.includes("harrow") || hay.includes("midgard")) return "midgard";
  if (hay.includes("doom") || hay.includes("narrative")) return "doom";
  if (hay.includes("abraham") || hay.includes("asgard") || hay.includes("palace")) return "asgard";
  return "custom";
}

export function eyebrowFor(slug: string | null, visibility: string): string {
  const official = officialCampaigns.find((campaign) => campaign.slug === slug);
  if (official) return official.eyebrow;
  if (visibility === "official") return "Official";
  if (visibility === "public") return "Open premise";
  return "Chronicle";
}
