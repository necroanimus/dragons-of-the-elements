import { modifierFor, type CharacterSheet, type StatName } from "@/lib/types";

export const FOCUS_GROUPS = [
  {
    label: "Essence",
    options: [
      "Essence · Wind (Mind)",
      "Essence · Fire (Spirit)",
      "Essence · Water (Body)",
      "Essence · Lightning",
      "Essence · Metal",
      "Essence · Ice",
      "Essence · Shadow",
      "Essence · Time",
      "Essence · Sound",
      "Essence · Anima",
      "Essence · Void",
    ],
  },
  {
    label: "Chakrah",
    options: [
      "Chakrah · Root (Strength)",
      "Chakrah · Sacral (Dexterity)",
      "Chakrah · Solar Plexus (Constitution)",
      "Chakrah · Heart (Faith)",
      "Chakrah · Throat (Wisdom)",
      "Chakrah · Third Eye (Incandescence)",
      "Chakrah · Crown (Intelligence)",
      "Chakrah · Soul Matrix",
      "Chakrah · Atherium",
    ],
  },
];

export const FOCUS_OPTIONS = FOCUS_GROUPS.flatMap((group) => group.options);

export type SheetInput = CharacterSheet & { notes: string };

export const blankSheet = (): SheetInput => ({
  name: "",
  concept: "",
  focus: "Essence · Wind (Mind)",
  strength: 10,
  dexterity: 14,
  constitution: 12,
  faith: 14,
  wisdom: 13,
  incandescence: 11,
  intelligence: 10,
  soulMatrix: 10,
  atherium: 12,
  level: 1,
  hp: 12,
  maxHp: 12,
  ac: 12,
  notes: "",
});

export function suggestedArmor(dexterity: number) {
  return 10 + modifierFor(dexterity);
}

export function suggestedHp(constitution: number) {
  return Math.max(1, 8 + modifierFor(constitution));
}

export const STAT_FIELDS: { key: StatName; label: string }[] = [
  { key: "strength", label: "Strength · Root" },
  { key: "dexterity", label: "Dexterity · Sacral" },
  { key: "constitution", label: "Constitution · Solar" },
  { key: "faith", label: "Faith · Heart" },
  { key: "wisdom", label: "Wisdom · Throat" },
  { key: "incandescence", label: "Incandescence · Eye" },
  { key: "intelligence", label: "Intelligence · Crown" },
  { key: "soulMatrix", label: "Soul Matrix" },
  { key: "atherium", label: "Atherium" },
];
