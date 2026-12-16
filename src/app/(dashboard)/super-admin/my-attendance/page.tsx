import { requireRole } from "@/lib/auth/guards";
import { getAttendanceRecapData } from "@/features/attendance/actions";
import { AttendanceRecapClient } from "@/features/attendance/AttendanceRecapClient";
import type { RecapPeriod } from "@/lib/attendance/late-calculator";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminMyAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; date?: string; status?: string }>;
}) {
  await requireRole(["super_admin"]);
  const sp = await searchParams;
  const period: RecapPeriod =
    sp.period === "daily" || sp.period === "weekly" ? sp.period : "monthly";

  const data = await getAttendanceRecapData({
    period,
    referenceDate: sp.date,
    status: sp.status ?? "all",
    personalOnly: true,
  });

  if (data.error) {
    return (
      <ErrorState
        title="Absensi Pribadi Tidak Tersedia"
        description={data.error}
      />
    );
  }

  return (
    <AttendanceRecapClient
      personalOnly
      period={data.period}
      referenceDate={data.referenceDate}
      startDate={data.startDate}
      endDate={data.endDate}
      rows={data.rows}
      summary={data.summary}
      employees={[]}
      selectedEmployeeId="all"
      selectedStatus={sp.status ?? "all"}
    />
  );
}
