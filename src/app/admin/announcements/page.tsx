import { AnnouncementControl } from "@/components/admin/AnnouncementControl";
import { requireAdminPage } from "@/lib/auth";
import { getAnnouncement } from "@/lib/settings";
import { Megaphone, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const announcement = getAnnouncement();
  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">Communication</p>
        <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
          Announcements
        </h1>
        <p className="mt-1 max-w-2xl text-[13px] text-muted">
          Switch on the emergency banner to show an urgent notice at the top of
          every public and delegate page within seconds.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <AnnouncementControl
          initialActive={Boolean(announcement?.is_active)}
          initialMessage={announcement?.message ?? ""}
        />

        <div className="space-y-4">
          <section className="card p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-alert/10 text-alert">
                <Megaphone className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[16px] font-bold tracking-tight text-primary">
                  Use it for real emergencies
                </h2>
                <p className="mt-1.5 text-[12px] leading-6 text-muted">
                  The banner is intentionally red and impossible to miss. Keep it
                  for schedule changes, evacuations, lost property and other
                  time-critical notices. Normal updates belong on the schedule.
                </p>
              </div>
            </div>
          </section>
          <section className="card p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist text-cyan-brand">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[16px] font-bold tracking-tight text-primary">
                  Updates land live
                </h2>
                <p className="mt-1.5 text-[12px] leading-6 text-muted">
                  Every page polls the announcement endpoint every 10 seconds, so
                  delegates see the message without refreshing. Turning it off
                  removes it everywhere just as quickly.
                </p>
              </div>
            </div>
          </section>
          {announcement && (
            <p className="px-1 text-[10.5px] text-subtle">
              Last updated{" "}
              {new Date(announcement.updated_at).toLocaleString("en-GB", {
                timeZone: "Asia/Kathmandu",
              })}{" "}
              by {announcement.updated_by || "the Secretariat"}.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
