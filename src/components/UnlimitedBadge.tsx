import { unlimitedBadge } from "@/lib/campaign-style";

export function UnlimitedBadge({ campaignType, universe }: { campaignType: string; universe: string }) {
  const label = unlimitedBadge(campaignType, universe);
  if (!label) return null;
  return <span className="badge">{label}</span>;
}
