import { redirect } from "next/navigation";
import { EmergencyBanner } from "@/components/EmergencyBanner";
import { BrandLink } from "@/components/BrandMark";
import { SignOutButton } from "@/components/SignOutButton";
import { PortalNav } from "@/components/portal/PortalNav";
import { OfflineSupport } from "@/components/portal/OfflineSupport";
import { requireDelegatePage } from "@/lib/auth";
import { getDelegate } from "@/lib/delegates";
import { getActiveAnnouncement } from "@/lib/settings";
import { PERSON_LABELS } from "@/lib/constants";
import { initialsOf } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = {
  manifest: "/manifest.webmanifest",
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "KWSMUN 7.0" },
};

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireDelegatePage();
  const delegate = getDelegate(session.delegateId);
  if (!delegate) redirect("/portal/login");
  const announcement = getActiveAnnouncement();
  const residential = delegate.package_type === "RESIDENTIAL";
  const board = delegate.person_type === "EB";

  const initials = initialsOf(delegate.full_name);

  return (
    <div className="flex min-h-screen flex-col bg-base">
      <div className="sticky top-0 z-50">
        <EmergencyBanner
          initial={{
            active: Boolean(announcement),
            message: announcement?.message ?? "",
          }}
        />
        <header className="glass-nav animate-slide-down border-b border-white/[0.07]">
          <div className="mx-auto flex h-[58px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <BrandLink href="/portal" compact />
              <span className="hidden h-5 w-px bg-white/10 sm:block" />
              <span className="hidden text-[11px] font-semibold uppercase tracking-[0.16em] text-subtle sm:block">
                {delegate.person_type === "DELEGATE" ? "Delegate" : PERSON_LABELS[delegate.person_type]} Portal
              </span>
            </div>
            <PortalNav residential={residential} board={board} variant="top" />
            <div className="flex items-center gap-2">
              <div className="hidden text-right sm:block">
                <p className="max-w-[160px] truncate text-[12px] font-semibold text-primary">
                  {delegate.full_name}
                </p>
                <p className="font-mono text-[10px] text-subtle">
                  {delegate.delegate_code}
                </p>
              </div>
              <div className="grid h-8 w-8 place-items-center rounded-full bg-navy-950 text-[11px] font-bold text-cyan-brand ring-1 ring-white/10">
                {initials || "D"}
              </div>
              <SignOutButton
                endpoint="/api/portal/logout"
                redirectTo="/portal/login"
                compact
              />
            </div>
          </div>
        </header>
      </div>
      <main className="animate-fade-up mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-12">
        {children}
      </main>
      <PortalNav residential={residential} board={board} />
      <OfflineSupport />
    </div>
  );
}
