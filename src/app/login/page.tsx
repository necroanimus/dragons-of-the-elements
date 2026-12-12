import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";
import { safeNextPath } from "@/lib/auth-token";

export const metadata = { title: "Enter" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getCurrentUser();
  const nextPath = safeNextPath((await searchParams).next);
  if (user) redirect(nextPath);
  return (
    <Shell user={null}>
      <AuthForm mode="login" nextPath={nextPath} />
    </Shell>
  );
}
