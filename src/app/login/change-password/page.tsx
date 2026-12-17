import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { adminUsesDefaultPassword, getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set a new password" };

export default async function ChangePasswordPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login?expired=1");
  const forced = adminUsesDefaultPassword(session.adminId);
  return (
    <AuthShell
      eyebrow="Security"
      title={forced ? "Choose your own password." : "Change your password."}
      subtitle={
        forced
          ? "This account still uses the default password that is published in the README. Set a private one before you continue."
          : "You will stay signed in on this device. Every other device is signed out."
      }
    >
      <ChangePasswordForm username={session.username} />
    </AuthShell>
  );
}
