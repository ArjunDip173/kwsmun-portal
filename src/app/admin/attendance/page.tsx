import { AttendanceBoard } from "@/components/admin/AttendanceBoard";
import { requireAdminPage } from "@/lib/auth";
import { getActiveDay } from "@/lib/settings";
import { attendanceForDay, quorumForDay } from "@/lib/reports";
import { countDelegates } from "@/lib/delegates";
import { rollCallSummaries } from "@/lib/committee";

export const dynamic = "force-dynamic";
export const metadata = { title: "Attendance & Quorum" };

export default async function AttendancePage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const activeDay = getActiveDay();
  return (
    <AttendanceBoard
      initial={{
        day: activeDay,
        activeDay,
        attendance: attendanceForDay(activeDay),
        quorum: quorumForDay(activeDay),
        rollCalls: rollCallSummaries(activeDay),
        counts: countDelegates(),
      }}
    />
  );
}
