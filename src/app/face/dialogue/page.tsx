import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";

export const metadata = { title: "Dialogue" };

export default async function DialoguePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/face/dialogue");
  const lines = await prisma.message.findMany({
    where: { role: { in: ["user", "assistant"] }, campaign: { ownerId: user.id, kind: "play" } },
    orderBy: { createdAt: "desc" },
    take: 80,
    include: { campaign: { select: { id: true, title: true } } },
  });
  return (
    <Shell user={user}>
      <p className="eyebrow">Face</p>
      <h1>Dialogue</h1>
      <p className="lede">Your lines and the answers, newest first. The full transcript still lives inside each chronicle.</p>
      <p className="library-nav"><Link href="/face">Back to your face</Link></p>
      {lines.length ? (
        <ol className="feed">
          {lines.map((line) => (
            <li key={line.id}>
              <p className="kicker">
                {line.role === "user" ? "You" : "Answer"} · {line.campaign.title}
              </p>
              <p>{line.content.slice(0, 400)}</p>
              <time dateTime={line.createdAt.toISOString()}>{formatWhen(line.createdAt.toISOString())} UTC</time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">No dialogue yet.</p>
      )}
    </Shell>
  );
}
