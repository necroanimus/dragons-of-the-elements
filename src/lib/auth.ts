import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, readSessionToken, signSessionToken } from "@/lib/auth-token";
import type { PublicUser } from "@/lib/types";

const userSelect = {
  id: true,
  email: true,
  displayName: true,
  bio: true,
  createdAt: true,
} as const;

function toPublic(user: {
  id: string;
  email: string;
  displayName: string;
  bio: string;
  createdAt: Date;
}): PublicUser {
  return { ...user, createdAt: user.createdAt.toISOString() };
}

export async function setSessionCookie(userId: string) {
  const token = await signSessionToken(userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const userId = await readSessionToken(token);
    if (!userId) return null;
    const user = await prisma.user.findUnique({ where: { id: userId }, select: userSelect });
    return user ? toPublic(user) : null;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, passwordHash: string) {
  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}
