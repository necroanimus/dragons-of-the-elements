import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";

export const metadata = { title: "Dice" };

export default async function DiceHistoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/face/dice");
  const rolls = await prisma.message.findMany({
    where: { role: "dice", campaign: { ownerId: user.id, kind: "play" } },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { campaign: { select: { id: true, title: true } } },
  });
  return (
    <Shell user={user}>
      <p className="eyebrow">Face</p>
      <h1>Dice</h1>
      <p className="lede">Every server roll from your chronicles. The guide and the personal narrator do not roll these.</p>
      <p className="library-nav"><Link href="/face">Back to your face</Link></p>
      {rolls.length ? (
        <ol className="feed">
          {rolls.map((roll) => (
            <li key={roll.id}>
              <p className="kicker">{formatWhen(roll.createdAt.toISOString())} UTC</p>
              <h3><Link href={`/campaigns/${roll.campaign.id}`}>{roll.campaign.title}</Link></h3>
              <pre className="summary">{roll.content}</pre>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">No dice yet. Ask the Game Master to resolve something uncertain.</p>
      )}
    </Shell>
  );
}
