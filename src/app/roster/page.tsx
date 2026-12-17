import { PrintButton } from "@/components/admin/PrintButton";
import { requireAdminPage } from "@/lib/auth";
import { searchDelegates } from "@/lib/delegates";
import { getActiveDay } from "@/lib/settings";
import { conferenceDayInfo } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Printable roster" };

/**
 * Paper fallback for when the Wi-Fi or laptop is down: a sign-in sheet per
 * committee with a box to tick on arrival. White page, no app chrome.
 */
export default async function RosterPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const { day } = await searchParams;
  const dayNumber = [1, 2, 3].includes(Number(day)) ? Number(day) : getActiveDay();
  const people = searchDelegates({ limit: 2000 });
  // One sheet per committee (its Executive Board first) and one per team.
  const groups = new Map<string, typeof people>();
  const dais = (person: (typeof people)[number]) => (person.person_type === "EB" ? 0 : 1);
  for (const person of [...people].sort((a, b) => dais(a) - dais(b))) {
    groups.set(person.committee, [...(groups.get(person.committee) ?? []), person]);
  }
  const label = conferenceDayInfo(dayNumber).label;

  return (
    <div className="min-h-screen bg-white p-6 text-[12px] text-black">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <div className="flex gap-2 text-sm">
          {[1, 2, 3].map((value) => (
            <a
              key={value}
              href={`/roster?day=${value}`}
              className={`rounded-md border px-3 py-1.5 ${value === dayNumber ? "bg-black text-white" : ""}`}
            >
              Day {value}
            </a>
          ))}
        </div>
        <PrintButton />
      </div>
      {[...groups.entries()].map(([committee, rows], index) => (
        <section key={committee} className="mb-8" style={{ breakAfter: index < groups.size - 1 ? "page" : "auto" }}>
          <h2 className="text-lg font-bold">{committee}</h2>
          <p className="mb-2 text-[11px]">
            KWSMUN 7.0 · Day {dayNumber} · {label} · {rows.length} people
          </p>
          <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left">
                {["ID", "Name", "School", "Portfolio / role", "Notes", "Present", "Initials"].map((head) => (
                  <th key={head} className="border border-black px-2 py-1">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="border border-black px-2 py-1.5 font-mono">{row.delegate_code}</td>
                  <td className="border border-black px-2 py-1.5 font-semibold">{row.full_name}</td>
                  <td className="border border-black px-2 py-1.5">{row.school}</td>
                  <td className="border border-black px-2 py-1.5">{row.portfolio}</td>
                  <td className="border border-black px-2 py-1.5">
                    {row.package_type === "RESIDENTIAL" ? "Res. " : ""}
                    {row.person_type === "DELEGATE" && (row.payment_status ?? "UNPAID") !== "PAID" ? "UNPAID " : ""}
                    {row.allergy_medical_notes && !/^no allergies$/i.test(row.allergy_medical_notes) ? row.allergy_medical_notes : ""}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-center">☐</td>
                  <td className="border border-black px-2 py-1.5" style={{ width: 70 }} />
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      ))}
    </div>
  );
}
