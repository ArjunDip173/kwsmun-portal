import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { PortalLoginForm } from "@/components/PortalLoginForm";
import { getDelegateSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Portal Sign In" };

export default async function PortalLoginPage() {
  const session = await getDelegateSession();
  if (session) redirect("/portal");

  return (
    <AuthShell
      eyebrow="Conference portal"
      title="Your pass, meals and hostel pass."
      subtitle="For delegates, the Executive Board, the Organising Committee and volunteers. Sign in with the ID and PIN from your KWSMUN welcome email."
      footer={
        <div className="rounded-2xl border border-line bg-mist/60 px-4 py-3.5 text-[11.5px] leading-5 text-muted">
          <span className="font-semibold text-primary">Can&apos;t find your PIN?</span>{" "}
          Visit the Secretariat desk with your school ID. The team can look up
          your credentials in seconds.
        </div>
      }
    >
      <Suspense fallback={<div className="h-[300px]" />}>
        <PortalLoginForm />
      </Suspense>
    </AuthShell>
  );
}
