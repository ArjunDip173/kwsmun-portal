import { requireAdminPage } from "@/lib/auth";
import { getPortalUrl, getSetting } from "@/lib/settings";
import {
  BookOpen,
  CalendarClock,
  DatabaseBackup,
  Laptop,
  ShieldCheck,
  TriangleAlert,
  Wifi,
  Camera,
  Users,
} from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff guide" };

const checklist = [
  {
    title: "Set the Portal URL",
    body: "Settings → Portal URL must be the https address on the school subdomain. Emails and sign-in links are built from it.",
  },
  {
    title: "Test email first",
    body: "Email dispatch → SMTP: save the settings, send the test message to yourself, then open the preview for one person of each role.",
  },
  {
    title: "Add everyone",
    body: "People → Add person, or Import CSV. Check committees in Settings first: delegates and the Executive Board choose from that list.",
  },
  {
    title: "Send credentials",
    body: "Email dispatch → choose a role, then Send all unsent. Anyone without email can be given a printed or copied slip.",
  },
];

const roles = [
  {
    title: "Delegates",
    points: [
      "Portal: gate pass, meal vouchers, agenda, files and hostel pass.",
      "See the notice their Executive Board posts.",
    ],
  },
  {
    title: "Executive Board (Chair, Vice-Chair, Director)",
    points: [
      "Everything a delegate has, plus a Committee tab on the portal.",
      "Roll call for each session, with quorum, and the committee notice.",
      "Roll calls appear under Attendance and can be exported.",
    ],
  },
  {
    title: "Organising Committee & volunteers",
    points: [
      "Gate pass, meals and (if residential) hostel like everyone else.",
      "A Master Admin can give them a staff login: gate, meal or hostel scanner, or the Secretariat console.",
      "Their staff username and password arrive in the same email.",
    ],
  },
];

const eventDay = [
  {
    icon: Wifi,
    title: "Wi-Fi",
    body: "Check the portal opens from every zone, including the hostel and the dining hall. Scanner phones must be on a network that can reach the server.",
  },
  {
    icon: Camera,
    title: "Cameras",
    body: "Cameras work only on the https address. Allow the camera when the phone asks. Every scanner also has a manual lookup.",
  },
  {
    icon: Laptop,
    title: "Devices",
    body: "Keep scanner phones charged and their screens awake. Sign out before handing a device to someone else.",
  },
  {
    icon: DatabaseBackup,
    title: "Backups",
    body: "The app snapshots itself every 6 hours and keeps the latest 30. Also download a backup at the end of each day.",
  },
  {
    icon: CalendarClock,
    title: "Active day",
    body: "The day is detected automatically on Dec 18–20, 2026. Outside those dates set it in Settings or on each scanner.",
  },
  {
    icon: ShieldCheck,
    title: "Staff logins",
    body: "One login per person, so the activity log shows who did what. Scanner logins only open their own station.",
  },
];

export default async function GuidePage() {
  await requireAdminPage();
  const portalUrl = getPortalUrl();
  const wifi = getSetting("campus_wifi", "");

  return (
    <div className="space-y-5">
      <header>
        <p className="eyebrow">Operations manual</p>
        <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
          Staff guide
        </h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-6 text-muted">
          What to do before the conference, who can do what, and how to keep
          things moving on the day.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-subtle">
            Delegate portal
          </p>
          <p className="mt-1 break-all font-mono text-[12.5px] font-semibold text-primary">
            {portalUrl}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-subtle">
            Admin console
          </p>
          <p className="mt-1 break-all font-mono text-[12.5px] font-semibold text-primary">
            {portalUrl}/login
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-subtle">
            Campus Wi-Fi
          </p>
          <p className="mt-1 text-[12.5px] font-semibold text-primary">
            {wifi || "Not set — add it in Settings"}
          </p>
        </div>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <BookOpen className="h-4 w-4 text-cyan-brand" />
          <h2 className="text-[17px] font-bold tracking-tight text-primary">
            Before the conference
          </h2>
        </div>
        <ol className="grid sm:grid-cols-2">
          {checklist.map((step, index) => (
            <li key={step.title} className="border-b border-line p-5">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-navy-950 text-[12px] font-bold text-cyan-brand">
                {index + 1}
              </span>
              <h3 className="mt-2.5 text-[14px] font-bold tracking-tight text-primary">
                {step.title}
              </h3>
              <p className="mt-1 text-[11.5px] leading-5 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {roles.map((role) => (
          <div key={role.title} className="card p-5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-cyan-brand" />
              <h3 className="text-[14px] font-bold tracking-tight text-primary">{role.title}</h3>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              {role.points.map((point) => (
                <li key={point} className="flex gap-2 text-[11.5px] leading-5 text-muted">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-cyan-brand" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <TriangleAlert className="h-4 w-4 text-alert" />
          <h2 className="text-[17px] font-bold tracking-tight text-primary">
            Event-day runbook
          </h2>
        </div>
        <div className="grid gap-0 sm:grid-cols-2 xl:grid-cols-3">
          {eventDay.map((item) => (
            <div
              key={item.title}
              className="border-b border-line p-5 last:border-b-0 sm:border-r sm:[&:nth-child(2n)]:border-r-0 xl:[&:nth-child(2n)]:border-r xl:[&:nth-child(3n)]:border-r-0"
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-mist text-cyan-brand">
                <item.icon className="h-4 w-4" />
              </span>
              <h3 className="mt-2.5 text-[13.5px] font-bold tracking-tight text-primary">
                {item.title}
              </h3>
              <p className="mt-1 text-[11.5px] leading-5 text-muted">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-[17px] font-bold tracking-tight text-primary">
          Troubleshooting
        </h2>
        <div className="mt-3 space-y-3">
          {[
            {
              q: "The camera will not open on a scanner",
              a: "Open the https address, not an IP or http one, and allow the camera in the browser's site settings. Meanwhile use the manual lookup.",
            },
            {
              q: "Someone cannot reach the portal",
              a: "Check they are on a network that can reach the school server. If others can open it, close the browser and try again; if nobody can, tell IT.",
            },
            {
              q: "Someone lost their PIN",
              a: "People → open their record → Reset and show new PIN. For a staff password, a Master Admin does the same there.",
            },
            {
              q: "Email sending fails",
              a: "Gmail and similar providers need an app password. Check host, port, username and app password under Email dispatch → SMTP. If the network blocks email, use the offline copy and download the pass.",
            },
            {
              q: "A duplicate scan alert appears",
              a: "Red means stop: they have already been admitted or have already had that meal. If it is a genuine mistake, use Undo on the scanner.",
            },
          ].map((item) => (
            <div
              key={item.q}
              className="rounded-xl border border-line bg-mist/40 px-4 py-3"
            >
              <p className="text-[12.5px] font-semibold text-primary">{item.q}</p>
              <p className="mt-1 text-[11.5px] leading-5 text-muted">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      <p className="px-1 pb-4 text-[10.5px] leading-5 text-subtle">
        Installing, hosting and moving the system are covered in the{" "}
        <span className="font-mono">For developers</span> folder that comes with the
        project.
      </p>
    </div>
  );
}
