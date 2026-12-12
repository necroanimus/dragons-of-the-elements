import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { setCampaignVisibility } from "@/lib/library/store";
import { issueMessage, visibilitySchema } from "@/lib/validators";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = visibilitySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: issueMessage(parsed.error) }, { status: 400 });
  const visibility = await setCampaignVisibility(user.id, id, parsed.data.visibility);
  if (!visibility) return NextResponse.json({ error: "That chronicle is not yours." }, { status: 404 });
  return NextResponse.json({ visibility });
}
