import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";

export const metadata = { title: "Adventures" };

export default async function AdventuresPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/face/adventures");
  const [mine, open] = await Promise.all([
    prisma.libraryEntry.findMany({
      where: { userId: user.id, kind: { in: ["adventure", "synopsis"] } },
      orderBy: { updatedAt: "desc" },
      take: 40,
      include: { campaign: { select: { id: true, title: true } } },
    }),
    prisma.libraryEntry.findMany({
      where: { visibility: "public", kind: { in: ["adventure", "synopsis"] }, NOT: { userId: user.id } },
      orderBy: { updatedAt: "desc" },
      take: 20,
      include: { campaign: { select: { id: true, title: true } } },
    }),
  ]);
  return (
    <Shell user={user}>
      <p className="eyebrow">Face</p>
      <h1>Adventures</h1>
      <p className="lede">Synopses of your chronicles, including private ones, and public synopses other players have opened.</p>
      <p className="library-nav"><Link href="/face">Back to your face</Link></p>
      <h2>Yours</h2>
      <div className="rule" />
      {mine.length ? <SynopsisList entries={mine} /> : <p className="empty">Open a chronicle and a synopsis will gather here.</p>}
      <h2>Public</h2>
      <div className="rule" />
      {open.length ? <SynopsisList entries={open} /> : <p className="empty">No public synopses from other players yet.</p>}
    </Shell>
  );
}

function SynopsisList({
  entries,
}: {
  entries: {
    id: string;
    kind: string;
    visibility: string;
    title: string;
    body: string;
    updatedAt: Date;
    campaign: { id: string; title: string } | null;
  }[];
}) {
  return (
    <ol className="feed">
      {entries.map((entry) => (
        <li key={entry.id}>
          <p className="kicker">
            {entry.kind} · {entry.visibility}
          </p>
          <h3>{entry.campaign ? <Link href={`/campaigns/${entry.campaign.id}`}>{entry.title || entry.campaign.title}</Link> : entry.title}</h3>
          <p>{entry.body.slice(0, 360)}</p>
          <time dateTime={entry.updatedAt.toISOString()}>{formatWhen(entry.updatedAt.toISOString())} UTC</time>
        </li>
      ))}
    </ol>
  );
}
