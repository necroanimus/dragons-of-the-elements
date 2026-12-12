import { PrismaClient } from "@prisma/client";
import { officialCampaigns } from "../src/lib/catalog";

const prisma = new PrismaClient();
const CHRONICLER_EMAIL = "chronicler@dragons.invalid";

async function main() {
  let chronicler = await prisma.user.findUnique({ where: { email: CHRONICLER_EMAIL } });
  if (!chronicler) {
    chronicler = await prisma.user.create({
      data: {
        email: CHRONICLER_EMAIL,
        displayName: "The Chronicler",
        passwordHash: "not-a-login",
        bio: "Keeps the official tales of the Tree of the Granted.",
      },
    });
  }

  for (const campaign of officialCampaigns) {
    await prisma.campaign.upsert({
      where: { slug: campaign.slug },
      update: {
        title: campaign.title,
        setting: campaign.setting,
        premise: campaign.premise,
        tone: campaign.tone,
        gmInstruction: campaign.gmInstruction,
        opening: campaign.opening,
        visibility: "official",
        kind: "template",
      },
      create: {
        ownerId: chronicler.id,
        kind: "template",
        slug: campaign.slug,
        title: campaign.title,
        setting: campaign.setting,
        premise: campaign.premise,
        tone: campaign.tone,
        gmInstruction: campaign.gmInstruction,
        opening: campaign.opening,
        visibility: "official",
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
