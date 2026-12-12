import { ComingSoon } from "@/components/ComingSoon";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Servers" };

export default async function ServersPage() {
  const user = await getCurrentUser();
  return (
    <Shell user={user}>
      <ComingSoon
        kicker="Phase 2"
        title="Servers"
        lede="A shared hall for the Tree, closer to a Discord server than to a solo chronicle. Players will stand in the same place and roleplay together, with AI bots running NPCs and storytellers."
        points={[
          "Locations are the dimensions of the Tree, Abraham's Palace in Asgard, and rooms players open themselves.",
          "Real-time presence so a scene can hold more than one person.",
          "The Gathering, Place, and GatheringMember tables are already in the data model. This page is the door, not the room.",
        ]}
      />
    </Shell>
  );
}
