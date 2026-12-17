import { EmergencyBanner } from "@/components/EmergencyBanner";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { getActiveAnnouncement } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const announcement = getActiveAnnouncement();
  return (
    <div className="flex min-h-screen flex-col">
      <div className="sticky top-0 z-50">
        <EmergencyBanner
          initial={{
            active: Boolean(announcement),
            message: announcement?.message ?? "",
          }}
        />
        <PublicHeader />
      </div>
      <main className="animate-fade-up flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
