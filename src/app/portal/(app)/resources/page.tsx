import { Download, FileText, MapPin, Wifi } from "lucide-react";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatBytes } from "@/lib/format";
import type { Resource } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resources" };

export default function PortalResourcesPage() {
  const resources = getDb()
    .prepare("SELECT * FROM resources ORDER BY uploaded_at DESC")
    .all() as Resource[];
  const settings = getSettings();

  return (
    <div className="space-y-5">
      <header>
        <p className="eyebrow">Delegate hub</p>
        <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
          Resources & campus info
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          Study guides, rules of procedure and maps from the Secretariat.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-2">
          {resources.map((resource) => (
            <div
              key={resource.id}
              className="card flex items-center justify-between gap-3 p-4"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist text-cyan-brand">
                  <FileText className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold leading-5 text-primary">
                    {resource.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-5 text-muted">
                    {resource.description || resource.file_name}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-subtle">
                    {formatBytes(resource.size_bytes)}
                  </p>
                </div>
              </div>
              <a
                href={`/api/resources/${resource.id}`}
                className="btn-secondary btn-sm shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Download</span>
              </a>
            </div>
          ))}
          {resources.length === 0 && (
            <div className="card px-6 py-14 text-center">
              <FileText className="mx-auto h-7 w-7 text-faint" />
              <p className="mt-3 text-[13.5px] font-semibold text-secondary">
                No resources yet
              </p>
              <p className="mt-1 text-[11.5px] text-subtle">
                Check back closer to the conference.
              </p>
            </div>
          )}
        </div>

        <aside className="space-y-3">
          <div className="rounded-2xl bg-navy-950 p-5 text-white">
            <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-cyan-brand">
              <Wifi className="h-4 w-4" />
            </span>
            <h2 className="mt-3 text-[16px] font-bold tracking-tight">
              Campus Wi-Fi
            </h2>
            <p className="mt-1.5 text-[11.5px] leading-5 text-white/55">
              {settings.campus_wifi || "Ask the Secretariat desk"}
            </p>
          </div>
          <div className="card p-5">
            <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-mist text-cyan-brand">
              <MapPin className="h-4 w-4" />
            </span>
            <h2 className="mt-3 text-[16px] font-bold tracking-tight text-primary">
              Campus map
            </h2>
            <ul className="mt-2 space-y-1.5 text-[11.5px] leading-5 text-muted">
              <li>Venue — Kathmandu World School, Nepal</li>
              <li>Arrival, registration & breakfast — 8:00 AM on Day 1, 8:30 AM on Days 2 and 3</li>
              <li>Room, hall and hostel directions — ask the Secretariat desk</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
