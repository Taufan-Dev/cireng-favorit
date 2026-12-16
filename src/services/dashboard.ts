import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AttendanceStatus, PayrollStatus } from "@/types";

export interface DailyAttendanceTrendPoint {
  date: string;
  label: string;
  present: number;
  late: number;
  absentOrLeave: number;
  totalLateMinutes: number;
}

export interface SuperAdminDashboardStats {
  activeEmployees: number;
  totalEmployees: number;
  todayCounts: Record<AttendanceStatus, number>;
  currentPayrollTotal: number;
  currentPayrollStatus: PayrollStatus | null;
  currentPayrollPeriod: string | null;
  trend: DailyAttendanceTrendPoint[];
  recentActivities: {
    id: string;
    action: string;
    entityType: string;
    description: string;
    createdAt: string;
    actorName: string;
  }[];
}

export interface AdminDashboardStats {
  activeEmployees: number;
  totalEmployees: number;
  todayCounts: Record<AttendanceStatus, number>;
  openSessions: {
    id: string;
    sessionName: string;
    workDate: string;
    startTime: string;
    endTime: string;
  }[];
  latestPayroll: {
    periodStart: string;
    periodEnd: string;
    status: PayrollStatus;
    grandTotal: number;
    totalEmployees: number;
  } | null;
  trend: DailyAttendanceTrendPoint[];
  recentSessions: {
    id: string;
    sessionName: string;
    workDate: string;
    status: string;
    updatedAt: string;
  }[];
}

export interface EmployeeDashboardStats {
  todayRecord: {
    status: AttendanceStatus | null;
    checkInAt: string | null;
    checkOutAt: string | null;
    lateMinutes: number;
    sessionName: string | null;
  };
  monthlyAttendanceCount: number;
  monthlyLateCount: number;
  monthlyLateMinutes: number;
  estimatedIncentive: number;
  latestPublishedPayslip: {
    payrollId: string;
    periodStart: string;
    periodEnd: string;
    netSalary: number;
    eligibleDays: number;
    publishedAt: string | null;
  } | null;
  recentRecords: {
    id: string;
    workDate: string;
    sessionName: string;
    status: AttendanceStatus;
    checkInAt: string | null;
    checkOutAt: string | null;
    lateMinutes: number;
  }[];
}

function getJakartaDateString(date = new Date()): string {
  // Menggunakan zona waktu Asia/Jakarta (WIB) untuk tanggal kerja lokal UMKM Indonesia
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getMonthBounds(dateStr: string): { start: string; end: string } {
  const [year, month] = dateStr.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, "0");
  return {
    start: `${year}-${mm}-01`,
    end: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

function getLastNDates(days: number, endDateStr: string): string[] {
  const [y, m, d] = endDateStr.split("-").map(Number);
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(y, m - 1, d - i));
    result.push(dt.toISOString().slice(0, 10));
  }
  return result;
}

function formatShortDay(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(dt);
}

function emptyAttendanceCounts(): Record<AttendanceStatus, number> {
  return {
    present: 0,
    late: 0,
    absent: 0,
    permission: 0,
    sick: 0,
  };
}

async function fetchAttendanceWindow(days: number) {
  const supabase = await createSupabaseServerClient();
  const today = getJakartaDateString();
  const dateWindow = getLastNDates(days, today);
  const startDate = dateWindow[0];

  const { data: sessions } = await supabase
    .from("attendance_sessions")
    .select("id, work_date")
    .gte("work_date", startDate)
    .lte("work_date", today);

  const sessionMap = new Map((sessions ?? []).map((s) => [s.id, s.work_date]));
  const sessionIds = (sessions ?? []).map((s) => s.id);

  let records: {
    session_id: string;
    status: AttendanceStatus;
    late_minutes: number;
  }[] = [];

  if (sessionIds.length > 0) {
    const { data } = await supabase
      .from("attendance_records")
      .select("session_id, status, late_minutes")
      .in("session_id", sessionIds);
    records = data ?? [];
  }

  const todayCounts = emptyAttendanceCounts();
  const byDate = new Map<string, DailyAttendanceTrendPoint>();

  for (const dateStr of dateWindow) {
    byDate.set(dateStr, {
      date: dateStr,
      label: formatShortDay(dateStr),
      present: 0,
      late: 0,
      absentOrLeave: 0,
      totalLateMinutes: 0,
    });
  }

  for (const rec of records) {
    const workDate = sessionMap.get(rec.session_id);
    if (!workDate) continue;

    if (workDate === today) {
      todayCounts[rec.status] += 1;
    }

    const bucket = byDate.get(workDate);
    if (bucket) {
      if (rec.status === "present") bucket.present += 1;
      else if (rec.status === "late") {
        bucket.late += 1;
        bucket.totalLateMinutes += rec.late_minutes ?? 0;
      } else {
        bucket.absentOrLeave += 1;
      }
    }
  }

  return {
    today,
    todayCounts,
    trend: dateWindow.map((d) => byDate.get(d)!),
  };
}

export async function getSuperAdminDashboardStats(): Promise<SuperAdminDashboardStats> {
  const supabase = await createSupabaseServerClient();

  const [
    employeesRes,
    windowStats,
    latestPayrollRes,
    auditRes,
  ] = await Promise.all([
    supabase.from("employees").select("id, employment_status"),
    fetchAttendanceWindow(7),
    supabase
      .from("payrolls")
      .select("period_start, period_end, status, grand_total")
      .order("period_end", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("audit_logs")
      .select("id, user_id, action, entity_type, description, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const empRows = employeesRes.data ?? [];
  const activeEmployees = empRows.filter(
    (e) => e.employment_status === "active"
  ).length;

  const auditRows = auditRes.data ?? [];
  const actorIds = Array.from(
    new Set(auditRows.map((a) => a.user_id).filter(Boolean) as string[])
  );
  const actorNames = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", actorIds);
    for (const actor of actors ?? []) {
      actorNames.set(actor.id, actor.full_name);
    }
  }

  const latestPayroll = latestPayrollRes.data;

  return {
    activeEmployees,
    totalEmployees: empRows.length,
    todayCounts: windowStats.todayCounts,
    currentPayrollTotal: latestPayroll ? Number(latestPayroll.grand_total) : 0,
    currentPayrollStatus: latestPayroll?.status ?? null,
    currentPayrollPeriod: latestPayroll
      ? `${latestPayroll.period_start} s.d. ${latestPayroll.period_end}`
      : null,
    trend: windowStats.trend,
    recentActivities: auditRows.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entity_type,
      description: a.description,
      createdAt: a.created_at,
      actorName: a.user_id ? actorNames.get(a.user_id) ?? "Pengguna" : "Sistem",
    })),
  };
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const supabase = await createSupabaseServerClient();

  const [
    employeesRes,
    windowStats,
    openSessionsRes,
    recentSessionsRes,
    latestPayrollRes,
  ] = await Promise.all([
    supabase.from("employees").select("id, employment_status"),
    fetchAttendanceWindow(7),
    supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date, start_time, end_time")
      .eq("status", "open")
      .order("work_date", { ascending: false }),
    supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date, status, updated_at")
      .order("updated_at", { ascending: false })
      .limit(6),
    supabase
      .from("payrolls")
      .select("period_start, period_end, status, grand_total, total_employees")
      .order("period_end", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const empRows = employeesRes.data ?? [];
  const activeEmployees = empRows.filter(
    (e) => e.employment_status === "active"
  ).length;

  return {
    activeEmployees,
    totalEmployees: empRows.length,
    todayCounts: windowStats.todayCounts,
    openSessions: (openSessionsRes.data ?? []).map((s) => ({
      id: s.id,
      sessionName: s.session_name,
      workDate: s.work_date,
      startTime: s.start_time,
      endTime: s.end_time,
    })),
    latestPayroll: latestPayrollRes.data
      ? {
          periodStart: latestPayrollRes.data.period_start,
          periodEnd: latestPayrollRes.data.period_end,
          status: latestPayrollRes.data.status,
          grandTotal: Number(latestPayrollRes.data.grand_total),
          totalEmployees: latestPayrollRes.data.total_employees,
        }
      : null,
    trend: windowStats.trend,
    recentSessions: (recentSessionsRes.data ?? []).map((s) => ({
      id: s.id,
      sessionName: s.session_name,
      workDate: s.work_date,
      status: s.status,
      updatedAt: s.updated_at,
    })),
  };
}

export async function getEmployeeDashboardStats(
  employeeId: string | null
): Promise<EmployeeDashboardStats> {
  if (!employeeId) {
    return {
      todayRecord: {
        status: null,
        checkInAt: null,
        checkOutAt: null,
        lateMinutes: 0,
        sessionName: null,
      },
      monthlyAttendanceCount: 0,
      monthlyLateCount: 0,
      monthlyLateMinutes: 0,
      estimatedIncentive: 0,
      latestPublishedPayslip: null,
      recentRecords: [],
    };
  }

  const supabase = await createSupabaseServerClient();
  const today = getJakartaDateString();
  const { start: monthStart, end: monthEnd } = getMonthBounds(today);

  const [recordsRes, payslipsRes, salaryRes] = await Promise.all([
    supabase
      .from("attendance_records")
      .select(
        "id, session_id, status, check_in_at, check_out_at, late_minutes, created_at"
      )
      .eq("employee_id", employeeId)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("payroll_details")
      .select("payroll_id, net_salary, eligible_days, total_incentive")
      .eq("employee_id", employeeId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("salary_settings")
      .select("daily_incentive, effective_from, effective_until")
      .eq("employee_id", employeeId)
      .lte("effective_from", today)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const recordRows = recordsRes.data ?? [];
  const sessionIds = Array.from(new Set(recordRows.map((r) => r.session_id)));
  const sessionMap = new Map<
    string,
    { sessionName: string; workDate: string }
  >();

  if (sessionIds.length > 0) {
    const { data: sessions } = await supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date")
      .in("id", sessionIds);
    for (const s of sessions ?? []) {
      sessionMap.set(s.id, {
        sessionName: s.session_name,
        workDate: s.work_date,
      });
    }
  }

  let todayRecord: EmployeeDashboardStats["todayRecord"] = {
    status: null,
    checkInAt: null,
    checkOutAt: null,
    lateMinutes: 0,
    sessionName: null,
  };

  let monthlyAttendanceCount = 0;
  let monthlyLateCount = 0;
  let monthlyLateMinutes = 0;
  const recentRecords: EmployeeDashboardStats["recentRecords"] = [];

  for (const r of recordRows) {
    const session = sessionMap.get(r.session_id);
    const workDate = session?.workDate ?? "";

    if (workDate === today && !todayRecord.status) {
      todayRecord = {
        status: r.status,
        checkInAt: r.check_in_at,
        checkOutAt: r.check_out_at,
        lateMinutes: r.late_minutes,
        sessionName: session?.sessionName ?? null,
      };
    }

    if (workDate >= monthStart && workDate <= monthEnd) {
      if (r.status === "present" || r.status === "late") {
        monthlyAttendanceCount += 1;
      }
      if (r.status === "late") {
        monthlyLateCount += 1;
        monthlyLateMinutes += r.late_minutes ?? 0;
      }
    }

    if (recentRecords.length < 7 && workDate) {
      recentRecords.push({
        id: r.id,
        workDate,
        sessionName: session?.sessionName ?? "Sesi Kerja",
        status: r.status,
        checkInAt: r.check_in_at,
        checkOutAt: r.check_out_at,
        lateMinutes: r.late_minutes,
      });
    }
  }

  let latestPublishedPayslip: EmployeeDashboardStats["latestPublishedPayslip"] =
    null;
  const payslipRows = payslipsRes.data ?? [];
  if (payslipRows.length > 0) {
    const payrollIds = payslipRows.map((p) => p.payroll_id);
    const { data: payrollHeaders } = await supabase
      .from("payrolls")
      .select("id, period_start, period_end, status, published_at")
      .in("id", payrollIds)
      .in("status", ["published", "revised"])
      .order("period_end", { ascending: false })
      .limit(1);

    const publishedHeader = payrollHeaders?.[0];
    if (publishedHeader) {
      const detail = payslipRows.find(
        (d) => d.payroll_id === publishedHeader.id
      );
      if (detail) {
        latestPublishedPayslip = {
          payrollId: publishedHeader.id,
          periodStart: publishedHeader.period_start,
          periodEnd: publishedHeader.period_end,
          netSalary: Number(detail.net_salary),
          eligibleDays: detail.eligible_days,
          publishedAt: publishedHeader.published_at,
        };
      }
    }
  }

  const dailyIncentive = salaryRes.data
    ? Number(salaryRes.data.daily_incentive)
    : 0;
  const estimatedIncentive = monthlyAttendanceCount * dailyIncentive;

  return {
    todayRecord,
    monthlyAttendanceCount,
    monthlyLateCount,
    monthlyLateMinutes,
    estimatedIncentive,
    latestPublishedPayslip,
    recentRecords,
  };
}
