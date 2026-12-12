import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { appendGuideTurn } from "@/lib/play-service";
import { issueMessage, messageSchema } from "@/lib/validators";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: issueMessage(parsed.error) }, { status: 400 });
  const result = await appendGuideTurn(user.id, id, parsed.data.content);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
