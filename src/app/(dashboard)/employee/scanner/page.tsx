import { requireRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  QrScannerClient,
  type ActiveSessionStatus,
} from "@/features/attendance/QrScannerClient";

export default async function EmployeeScannerPage() {
  const user = await requireRole(["employee"]);
  const employeeId = user.employee?.id ?? null;

  let openSessions: ActiveSessionStatus[] = [];

  if (employeeId) {
    const supabase = await createSupabaseServerClient();
    const { data: sessions } = await supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date, check_in_deadline")
      .eq("status", "open")
      .order("work_date", { ascending: false });

    const sessionList = sessions ?? [];
    const sessionIds = sessionList.map((s) => s.id);
    const recordBySession = new Map<
      string,
      {
        status: string;
        check_in_at: string | null;
        check_out_at: string | null;
        late_minutes: number;
      }
    >();

    if (sessionIds.length > 0) {
      const { data: records } = await supabase
        .from("attendance_records")
        .select("session_id, status, check_in_at, check_out_at, late_minutes")
        .eq("employee_id", employeeId)
        .in("session_id", sessionIds);

      for (const r of records ?? []) {
        recordBySession.set(r.session_id, r);
      }
    }

    openSessions = sessionList.map((s) => {
      const rec = recordBySession.get(s.id);
      return {
        id: s.id,
        sessionName: s.session_name,
        workDate: s.work_date,
        checkInDeadline: s.check_in_deadline,
        hasCheckedIn: Boolean(rec?.check_in_at),
        hasCheckedOut: Boolean(rec?.check_out_at),
        checkInAt: rec?.check_in_at ?? null,
        checkOutAt: rec?.check_out_at ?? null,
        status: rec?.status ?? null,
        lateMinutes: rec?.late_minutes ?? 0,
      };
    });
  }

  return (
    <QrScannerClient
      hasEmployeeLink={Boolean(employeeId)}
      employeeCode={user.employee?.employeeCode ?? null}
      openSessions={openSessions}
    />
  );
}
