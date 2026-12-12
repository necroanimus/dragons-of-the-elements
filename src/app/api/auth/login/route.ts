import { NextResponse } from "next/server";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { issueMessage, loginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: issueMessage(parsed.error) }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  const matches = user ? await verifyPassword(parsed.data.password, user.passwordHash) : false;
  if (!user || !matches) {
    return NextResponse.json({ error: "That email and password do not match." }, { status: 401 });
  }
  await setSessionCookie(user.id);
  return NextResponse.json({ id: user.id, displayName: user.displayName });
}
