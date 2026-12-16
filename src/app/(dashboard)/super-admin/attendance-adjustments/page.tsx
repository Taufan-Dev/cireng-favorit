import { requireRole } from "@/lib/auth/guards";
import { listAttendanceAdjustmentsData } from "@/features/attendance/actions";
import { AttendanceAdjustmentsClient } from "@/features/attendance/AttendanceAdjustmentsClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminAttendanceAdjustmentsPage() {
  await requireRole(["super_admin"]);
  const data = await listAttendanceAdjustmentsData();

  if (data.error) {
    return (
      <ErrorState
        title="Gagal Memuat Koreksi Absensi"
        description={data.error}
      />
    );
  }

  return (
    <AttendanceAdjustmentsClient
      adjustments={data.adjustments}
      employees={data.employees}
      sessions={data.sessions}
    />
  );
}
