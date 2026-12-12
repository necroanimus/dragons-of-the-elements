import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { issueMessage, profileSchema } from "@/lib/validators";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: issueMessage(parsed.error) }, { status: 400 });
  }
  const saved = await prisma.user.update({
    where: { id: user.id },
    data: { displayName: parsed.data.displayName, bio: parsed.data.bio },
    select: { id: true, displayName: true, bio: true },
  });
  return NextResponse.json(saved);
}
