import { requireRole } from "@/lib/auth/guards";
import { getAttendanceRecapData } from "@/features/attendance/actions";
import { AttendanceRecapClient } from "@/features/attendance/AttendanceRecapClient";
import type { RecapPeriod } from "@/lib/attendance/late-calculator";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminAttendanceRecapPage({
  searchParams,
}: {
  searchParams: Promise<{
    period?: string;
    date?: string;
    employeeId?: string;
    status?: string;
  }>;
}) {
  await requireRole(["super_admin"]);
  const sp = await searchParams;
  const period: RecapPeriod =
    sp.period === "daily" || sp.period === "weekly" ? sp.period : "monthly";

  const data = await getAttendanceRecapData({
    period,
    referenceDate: sp.date,
    employeeId: sp.employeeId ?? "all",
    status: sp.status ?? "all",
  });

  if (data.error) {
    return (
      <ErrorState
        title="Gagal Memuat Rekap Absensi"
        description={data.error}
      />
    );
  }

  return (
    <AttendanceRecapClient
      period={data.period}
      referenceDate={data.referenceDate}
      startDate={data.startDate}
      endDate={data.endDate}
      rows={data.rows}
      summary={data.summary}
      employees={data.employees}
      selectedEmployeeId={sp.employeeId ?? "all"}
      selectedStatus={sp.status ?? "all"}
    />
  );
}
