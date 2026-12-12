import Link from "next/link";
import { redirect } from "next/navigation";
import { UnlimitedBadge } from "@/components/UnlimitedBadge";
import { FaceEditor } from "@/components/FaceEditor";
import { PersonalAiSettings } from "@/components/PersonalAiSettings";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";

export const metadata = { title: "Face" };

const KIND_LABEL: Record<string, string> = {
  campaign_created: "Chronicle opened",
  character_created: "Soul named",
  scene: "Scene",
};

export default async function FacePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/face");
  const [events, characters, chronicleCount, libraryNews] = await Promise.all([
    prisma.feedEvent.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { campaign: { select: { title: true, id: true, campaignType: true, universe: true } } },
    }),
    prisma.character.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      include: { campaign: { select: { id: true, title: true } } },
    }),
    prisma.campaign.count({ where: { ownerId: user.id, kind: "play" } }),
    prisma.libraryEntry.findMany({
      where: { visibility: "public" },
      orderBy: { createdAt: "desc" },
      take: 24,
      include: { campaign: { select: { id: true, title: true, campaignType: true, universe: true } } },
    }),
  ]);

  const groups = new Map<string, typeof characters>();
  for (const character of characters) {
    const key = character.name.trim().toLowerCase();
    const list = groups.get(key) ?? [];
    list.push(character);
    groups.set(key, list);
  }

  return (
    <Shell user={user}>
      <div data-testid="face-page" className="face-grid">
        <section className="panel stack">
          <p className="eyebrow">Face</p>
          <h1>{user.displayName}</h1>
          <p className="lede">{user.bio || "No oath written yet."}</p>
          <p className="fine">
            {chronicleCount} {chronicleCount === 1 ? "chronicle" : "chronicles"} · {characters.length}{" "}
            {characters.length === 1 ? "soul" : "souls"} · joined {formatWhen(user.createdAt)} UTC
          </p>
          <FaceEditor displayName={user.displayName} bio={user.bio} />
          <nav className="library-nav" aria-label="Library pages">
            <Link className="btn btn-ghost" href="/face/dice">Dice</Link>
            <Link className="btn btn-ghost" href="/face/dialogue">Dialogue</Link>
            <Link className="btn btn-ghost" href="/face/adventures">Adventures</Link>
          </nav>
        </section>
        <section>
          <h2>The news of your tales</h2>
          <div className="rule" />
          {events.length ? (
            <ol className="feed">
              {events.map((event) => (
                <li key={event.id}>
                  <p className="kicker">
                    {KIND_LABEL[event.kind] ?? event.kind}
                    {event.campaign ? ` · ${event.campaign.title}` : ""}
                  </p>
                  {event.campaign ? <UnlimitedBadge campaignType={event.campaign.campaignType} universe={event.campaign.universe} /> : null}
                  <h3>
                    {event.campaign ? <Link href={`/campaigns/${event.campaign.id}`}>{event.title}</Link> : event.title}
                  </h3>
                  <p>{event.body}</p>
                  <time dateTime={event.createdAt.toISOString()}>{formatWhen(event.createdAt.toISOString())} UTC</time>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty">Your face is quiet. Open a chronicle and it will start keeping the news.</p>
          )}
        </section>
      </div>
      <PersonalAiSettings />
      <section>
        <h2>Public library</h2>
        <div className="rule" />
        {libraryNews.length ? (
          <ol className="feed">
            {libraryNews.map((entry) => (
              <li key={entry.id}>
                <p className="kicker">
                  {entry.kind}
                  {entry.campaign ? ` · ${entry.campaign.title}` : ""}
                </p>
                {entry.campaign ? <UnlimitedBadge campaignType={entry.campaign.campaignType} universe={entry.campaign.universe} /> : null}
                <h3>{entry.campaign ? <Link href={`/campaigns/${entry.campaign.id}`}>{entry.title || entry.campaign.title}</Link> : entry.title || "A public note"}</h3>
                <p>{entry.body.slice(0, 220)}</p>
                <time dateTime={entry.createdAt.toISOString()}>{formatWhen(entry.createdAt.toISOString())} UTC</time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">No public notes yet. A chronicle can be opened to other players from its library switch.</p>
        )}
      </section>
      <section>
        <h2>Souls across campaigns</h2>
        <div className="rule" />
        {groups.size ? (
          <div className="stack">
            {[...groups.entries()].map(([key, list]) => (
              <article key={key} className="soul-card">
                <h3>{list[0].name}</h3>
                <ul className="soon-list">
                  {list.map((character) => (
                    <li key={character.id}>
                      <Link href={`/campaigns/${character.campaign.id}`}>{character.campaign.title}</Link>
                      {" · "}
                      {character.focus} · level {character.level} · HP {character.hp}/{character.maxHp}
                      <br />
                      <span className="fine">{character.concept}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        ) : (
          <p className="empty">No souls inscribed yet. A chronicle can hold one.</p>
        )}
      </section>
    </Shell>
  );
}
