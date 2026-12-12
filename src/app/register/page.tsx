import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Join" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect("/campaigns");
  return (
    <Shell user={null}>
      <AuthForm mode="register" nextPath="/campaigns" />
    </Shell>
  );
}
