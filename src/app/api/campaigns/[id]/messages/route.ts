import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { appendLocalTurn, appendTurn } from "@/lib/play-service";
import { issueMessage, messageSchema } from "@/lib/validators";

export const maxDuration = 60;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: issueMessage(parsed.error) }, { status: 400 });
  }
  const result = parsed.data.narration
    ? await appendLocalTurn(user.id, id, parsed.data.content, parsed.data.narration, parsed.data.providerLabel || "Personal model")
    : await appendTurn(user.id, id, parsed.data.content);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
