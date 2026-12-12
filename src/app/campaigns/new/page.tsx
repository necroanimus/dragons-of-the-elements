import { redirect } from "next/navigation";
import { NewCampaignForm } from "@/components/NewCampaignForm";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Open a chronicle" };

export default async function NewCampaignPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/campaigns/new");
  return (
    <Shell user={user}>
      <NewCampaignForm />
    </Shell>
  );
}
