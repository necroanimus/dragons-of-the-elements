import Link from "next/link";
import { Shell } from "@/components/Shell";
import { Mark } from "@/components/Mark";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function HomePage() {
  const user = await getCurrentUser();
  const latest = user
    ? await prisma.campaign.findFirst({
        where: { ownerId: user.id, kind: "play" },
        orderBy: { updatedAt: "desc" },
        select: { id: true, title: true },
      })
    : null;

  return (
    <Shell user={user}>
      <section className="hero hero-art" aria-label="Four elemental dragons circling the glowing Tree of the Granted">
        <Mark size={84} />
        <p className="eyebrow">Charles Fuentes · a homebrew of chakra and essence</p>
        <h1>Dragons of the Elements</h1>
        <p className="lede">
          Play in the Tree of the Granted with an AI Game Master. Speak, sneak, cast, bargain, or invent a sutra. The world will answer. It will not end you for a wrong choice, and it will not hand you a menu.
        </p>
        <div className="hero-actions">
          {user ? (
            <>
              <Link className="btn btn-primary" href="/campaigns">
                Browse campaigns
              </Link>
              {latest ? (
                <Link className="btn btn-ghost" href={`/campaigns/${latest.id}`}>
                  Continue {latest.title}
                </Link>
              ) : null}
            </>
          ) : (
            <>
              <Link className="btn btn-primary" href="/register">
                Join the Tree
              </Link>
              <Link className="btn btn-ghost" href="/login">
                Enter
              </Link>
            </>
          )}
        </div>
        <p className="fine">Wind, fire, and water. Midgard to the 14th Dimension. Dice when they matter.</p>
      </section>
    </Shell>
  );
}
