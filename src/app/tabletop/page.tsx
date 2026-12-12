import { ComingSoon } from "@/components/ComingSoon";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Tabletop" };

export default async function TabletopPage() {
  const user = await getCurrentUser();
  return (
    <Shell user={user}>
      <ComingSoon
        kicker="Phase 3"
        title="Tabletop"
        lede="A combat table in the manner of a virtual tabletop: a grid, tokens, movement, and the chronicle's chat along the side. Phase 1 keeps the dice in the conversation, where the story already knows how to use them."
        points={[
          "A grid with tokens for characters and NPCs, and movement that spends the turn's speed.",
          "The same Game Master and the same memory, beside the map rather than instead of it.",
          "Tabletop and GridToken are reserved in the schema so this page can be built without a new account model.",
        ]}
      />
    </Shell>
  );
}
