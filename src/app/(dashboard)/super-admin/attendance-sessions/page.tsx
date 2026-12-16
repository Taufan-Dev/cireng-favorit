import { requireRole } from "@/lib/auth/guards";
import { listAttendanceSessionsData } from "@/features/sessions/actions";
import { SessionManagementClient } from "@/features/sessions/SessionManagementClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminAttendanceSessionsPage() {
  await requireRole(["super_admin"]);
  const data = await listAttendanceSessionsData();

  if (data.error) {
    return (
      <ErrorState
        title="Gagal Memuat Sesi Absensi"
        description={data.error}
      />
    );
  }

  return (
    <SessionManagementClient
      sessions={data.sessions}
      schedules={data.schedules}
      employees={data.employees}
    />
  );
}
