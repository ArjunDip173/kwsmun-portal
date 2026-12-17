import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { getAdminSession, scannerHome } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin Sign In" };

export default async function LoginPage() {
  const session = await getAdminSession();
  if (session) {
    redirect(
      session.role === "SCANNER_ADMIN"
        ? scannerHome(session.scannerType)
        : "/admin",
    );
  }

  return (
    <AuthShell
      eyebrow="Admin console"
      title="Sign in to run the conference."
      subtitle="Master Admins and Secretariat manage delegates, schedules, meals and communications. Scanner volunteers go straight to their assigned scanner."
      footer={
        <div className="rounded-2xl border border-line bg-mist/60 px-4 py-3.5 text-[11.5px] leading-5 text-muted">
          <span className="font-semibold text-primary">First boot?</span> The Master
          Admin username and password come from your <code>.env</code> file. Ask
          the tech lead if you do not have them.
        </div>
      }
    >
      <Suspense fallback={<div className="h-[300px]" />}>
        <AdminLoginForm />
      </Suspense>
    </AuthShell>
  );
}
