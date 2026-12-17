import Link from "next/link";
import {
  ArrowRight,
  Download,
  FileText,
  MapPin,
  Wifi,
} from "lucide-react";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatBytes } from "@/lib/format";
import type { Resource } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Resources & Campus Info" };

export default function ResourcesPage() {
  const db = getDb();
  const resources = db
    .prepare("SELECT * FROM resources ORDER BY uploaded_at DESC")
    .all() as Resource[];
  const settings = getSettings();

  const grouped = resources.reduce<Record<string, Resource[]>>((acc, resource) => {
    const key = resource.category || "GENERAL";
    acc[key] = acc[key] || [];
    acc[key].push(resource);
    return acc;
  }, {});

  return (
    <div>
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="eyebrow">Delegate preparation</p>
          <h1 className="mt-2 text-[40px] font-extrabold tracking-[-0.035em] text-primary sm:text-[56px]">
            Resources & campus info
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-muted">
            Study guides, rules of procedure, maps and everything else the
            Secretariat has shared for KWSMUN 7.0.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_340px]">
          <div className="space-y-8">
            {Object.entries(grouped).map(([category, items]) => (
              <div key={category}>
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-[18px] font-bold tracking-tight text-primary">
                    {category.charAt(0) + category.slice(1).toLowerCase()}
                  </h2>
                  <span className="pill bg-surface text-muted ring-1 ring-line">
                    {items.length} {items.length === 1 ? "file" : "files"}
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {items.map((resource) => (
                    <div
                      key={resource.id}
                      className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist text-cyan-brand">
                          <FileText className="h-[18px] w-[18px]" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold leading-5 text-primary">
                            {resource.title}
                          </p>
                          <p className="mt-0.5 text-[12px] leading-5 text-muted">
                            {resource.description || resource.file_name}
                          </p>
                          <p className="mt-1 text-[10.5px] uppercase tracking-[0.08em] text-subtle">
                            {resource.file_name} · {formatBytes(resource.size_bytes)}
                          </p>
                        </div>
                      </div>
                      <a
                        href={`/api/resources/${resource.id}`}
                        className="btn-secondary btn-sm shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {resources.length === 0 && (
              <div className="card px-6 py-16 text-center">
                <FileText className="mx-auto h-7 w-7 text-faint" />
                <p className="mt-3 text-[14px] font-semibold text-secondary">
                  No resources uploaded yet
                </p>
                <p className="mt-1 text-[12.5px] text-subtle">
                  The Secretariat will publish guides closer to the conference.
                </p>
              </div>
            )}
          </div>

          <aside className="space-y-3">
            <div className="rounded-2xl bg-navy-950 p-6 text-white">
              <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-cyan-brand">
                <Wifi className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-[17px] font-bold tracking-tight">
                Campus Wi-Fi
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-6 text-white/55">
                Connect before you open the delegate portal.
              </p>
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-3 font-mono text-[12px] text-cyan-brand">
                {settings.campus_wifi || "Ask the Secretariat desk"}
              </p>
            </div>
            <div className="card p-6">
              <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-mist text-cyan-brand">
                <MapPin className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-[17px] font-bold tracking-tight text-primary">
                Finding your way
              </h3>
              <ul className="mt-3 space-y-2 text-[12.5px] leading-5 text-muted">
                <li>Venue — Kathmandu World School, Nepal</li>
                <li>Arrival, registration & breakfast — 8:00 AM on Day 1, 8:30 AM on Days 2 and 3</li>
                <li>Room, hall and hostel directions — ask the Secretariat desk</li>
              </ul>
            </div>
            <div className="card p-6">
              <h3 className="text-[15px] font-bold tracking-tight text-primary">
                Need help?
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-6 text-muted">
                Secretariat desk in the main lobby, or email{" "}
                <a
                  href="mailto:mun@kws.edu.np"
                  className="font-semibold text-cyan-brand"
                >
                  mun@kws.edu.np
                </a>
                .
              </p>
              <Link href="/portal/login" className="btn-primary btn-sm mt-4 w-full">
                Delegate portal
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
