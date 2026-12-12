import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createCampaign } from "@/lib/play-service";
import { campaignSchema, issueMessage } from "@/lib/validators";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = campaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: issueMessage(parsed.error) }, { status: 400 });
  }
  const result = await createCampaign(user.id, parsed.data);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ campaign: { id: result.campaignId } });
}
