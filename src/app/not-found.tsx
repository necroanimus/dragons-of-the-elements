import Link from "next/link";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";

export default async function NotFound() {
  const user = await getCurrentUser();
  return (
    <Shell user={user}>
      <div className="panel stack">
        <p className="eyebrow">Off the path</p>
        <h1>This path is not on the Tree</h1>
        <p className="lede">The page is missing. Your chronicles are where you left them.</p>
        <Link className="btn btn-primary" href={user ? "/campaigns" : "/"}>
          {user ? "Back to campaigns" : "Return"}
        </Link>
      </div>
    </Shell>
  );
}
