import { requireRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  QrDisplayClient,
  type OpenQrSessionItem,
} from "@/features/qr/QrDisplayClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminQrDisplayPage() {
  await requireRole(["super_admin"]);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("attendance_sessions")
    .select("id, session_name, work_date, start_time, end_time, check_in_deadline")
    .eq("status", "open")
    .order("work_date", { ascending: false })
    .order("start_time", { ascending: false });

  if (error) {
    return (
      <ErrorState
        title="Gagal Memuat Sesi Aktif"
        description={error.message}
      />
    );
  }

  const openSessions: OpenQrSessionItem[] = (data ?? []).map((s) => ({
    id: s.id,
    sessionName: s.session_name,
    workDate: s.work_date,
    startTime: s.start_time,
    endTime: s.end_time,
    checkInDeadline: s.check_in_deadline,
  }));

  return (
    <QrDisplayClient
      openSessions={openSessions}
      sessionsManageHref="/super-admin/attendance-sessions"
    />
  );
}
