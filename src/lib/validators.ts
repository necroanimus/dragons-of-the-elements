import { z } from "zod";

const stat = z.number().int().min(1).max(40);

export const registerSchema = z.object({
  displayName: z.string().trim().min(2).max(40),
  email: z.string().trim().email().max(120).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(120).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(200),
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(40),
  bio: z.string().trim().max(280),
});

export const campaignSchema = z.object({
  templateId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).max(80).optional(),
  setting: z.string().trim().min(1).max(2000).optional(),
  premise: z.string().trim().min(1).max(4000).optional(),
  tone: z.string().trim().min(1).max(300).optional(),
  gmInstruction: z.string().trim().max(2000).optional(),
  visibility: z.enum(["private", "public"]).optional(),
  campaignType: z.enum(["dote", "unlimited"]).optional(),
  universe: z.string().trim().max(80).optional(),
  rulesStyle: z.enum(["dnd", "narrative", "custom"]).optional(),
  rulesCustom: z.string().trim().max(200).optional(),
});

export const styleSchema = z.object({
  campaignType: z.enum(["dote", "unlimited"]),
  universe: z.string().trim().max(80).optional(),
  rulesStyle: z.enum(["dnd", "narrative", "custom"]),
  rulesCustom: z.string().trim().max(200).optional(),
});

export const messageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  narration: z.string().trim().min(20).max(4000).optional(),
  providerLabel: z.string().trim().max(80).optional(),
});

export const visibilitySchema = z.object({
  visibility: z.enum(["private", "public"]),
});

export const characterSchema = z.object({
  name: z.string().trim().min(1).max(60),
  concept: z.string().trim().min(1).max(500),
  focus: z.string().trim().min(1).max(80),
  strength: stat,
  dexterity: stat,
  constitution: stat,
  faith: stat,
  wisdom: stat,
  incandescence: stat,
  intelligence: stat,
  soulMatrix: stat,
  atherium: stat,
  level: z.number().int().min(1).max(999),
  hp: z.number().int().min(0).max(9999),
  maxHp: z.number().int().min(1).max(9999),
  ac: z.number().int().min(1).max(40),
  notes: z.string().max(2000).optional(),
});

export function issueMessage(error: z.ZodError) {
  const field = error.issues[0]?.path[0];
  if (field === "email") return "Enter a valid email.";
  if (field === "password") return "Use at least 8 characters for the password.";
  if (field === "displayName") return "Give yourself a name of at least 2 characters.";
  if (field === "content") return "Say what your character does before you send it.";
  if (field === "title") return "Give the chronicle a title.";
  if (field === "name") return "Give the character a name.";
  return "Check the form and try again.";
}
