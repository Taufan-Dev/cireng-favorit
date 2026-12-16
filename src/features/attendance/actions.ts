"use server";

import { revalidatePath } from "next/cache";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";
import {
  computeDateRangeForPeriod,
  getJakartaTodayDateString,
  type RecapPeriod,
} from "@/lib/attendance/late-calculator";
import {
  combineJakartaDateTime,
  extractJakartaTimeHHMM,
} from "@/lib/attendance/session-rules";
import {
  correctAttendanceSchema,
  type CorrectAttendanceInput,
} from "@/schemas/attendance";
import type { ActionResult } from "@/features/auth/actions";
import type { AttendanceStatus } from "@/types";

export interface AttendanceRecapRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  position: string;
  sessionId: string;
  sessionName: string;
  workDate: string;
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  checkInHHMM: string;
  checkOutHHMM: string;
  lateMinutes: number;
  notes: string | null;
}

export interface AttendanceRecapSummary {
  total: number;
  present: number;
  late: number;
  permission: number;
  sick: number;
  absent: number;
  totalLateMinutes: number;
}

export interface AttendanceAdjustmentRow {
  id: string;
  attendanceRecordId: string;
  employeeCode: string;
  employeeName: string;
  sessionName: string;
  workDate: string;
  previousStatus: string;
  newStatus: string;
  previousCheckIn: string | null;
  newCheckIn: string | null;
  previousCheckOut: string | null;
  newCheckOut: string | null;
  reason: string;
  adjustedByName: string;
  createdAt: string;
}

export async function getAttendanceRecapData(params: {
  period?: RecapPeriod;
  referenceDate?: string;
  employeeId?: string;
  status?: string;
  personalOnly?: boolean;
}): Promise<{
  period: RecapPeriod;
  referenceDate: string;
  startDate: string;
  endDate: string;
  rows: AttendanceRecapRow[];
  summary: AttendanceRecapSummary;
  employees: { id: string; employeeCode: string; fullName: string }[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin", "employee"]);
  const today = getJakartaTodayDateString();
  const period: RecapPeriod = params.period ?? "monthly";
  const referenceDate = params.referenceDate || today;

  const emptySummary: AttendanceRecapSummary = {
    total: 0,
    present: 0,
    late: 0,
    permission: 0,
    sick: 0,
    absent: 0,
    totalLateMinutes: 0,
  };

  if (!auth.ok) {
    return {
      period,
      referenceDate,
      startDate: referenceDate,
      endDate: referenceDate,
      rows: [],
      summary: emptySummary,
      employees: [],
      error: auth.error,
    };
  }

  const isPersonal = params.personalOnly || auth.user.role === "employee";
  if (isPersonal && !auth.user.employee?.id) {
    return {
      period,
      referenceDate,
      startDate: referenceDate,
      endDate: referenceDate,
      rows: [],
      summary: emptySummary,
      employees: [],
      error: "Akun Anda belum terhubung dengan data karyawan.",
    };
  }

  const { startDate, endDate } = computeDateRangeForPeriod(
    period,
    referenceDate
  );

  const supabase = await createSupabaseServerClient();

  const [sessionsRes, employeesRes] = await Promise.all([
    supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date")
      .gte("work_date", startDate)
      .lte("work_date", endDate)
      .order("work_date", { ascending: false }),
    isPersonal
      ? Promise.resolve({ data: [], error: null })
      : supabase
          .from("employees")
          .select("id, employee_code, full_name")
          .order("employee_code", { ascending: true }),
  ]);

  if (sessionsRes.error) {
    return {
      period,
      referenceDate,
      startDate,
      endDate,
      rows: [],
      summary: emptySummary,
      employees: [],
      error: `Gagal memuat sesi absensi: ${sessionsRes.error.message}`,
    };
  }

  const sessions = sessionsRes.data ?? [];
  const sessionIds = sessions.map((s) => s.id);
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));

  const employees = (employeesRes.data ?? []).map((e) => ({
    id: e.id,
    employeeCode: e.employee_code,
    fullName: e.full_name,
  }));

  if (sessionIds.length === 0) {
    return {
      period,
      referenceDate,
      startDate,
      endDate,
      rows: [],
      summary: emptySummary,
      employees,
    };
  }

  let recQuery = supabase
    .from("attendance_records")
    .select(
      "id, employee_id, session_id, status, check_in_at, check_out_at, late_minutes, notes"
    )
    .in("session_id", sessionIds)
    .order("created_at", { ascending: false });

  if (isPersonal && auth.user.employee?.id) {
    recQuery = recQuery.eq("employee_id", auth.user.employee.id);
  } else if (params.employeeId && params.employeeId !== "all") {
    recQuery = recQuery.eq("employee_id", params.employeeId);
  }

  if (
    params.status &&
    params.status !== "all" &&
    ["present", "late", "absent", "permission", "sick"].includes(params.status)
  ) {
    recQuery = recQuery.eq("status", params.status as AttendanceStatus);
  }

  const { data: records, error: recError } = await recQuery;
  if (recError) {
    return {
      period,
      referenceDate,
      startDate,
      endDate,
      rows: [],
      summary: emptySummary,
      employees,
      error: `Gagal memuat rekap absensi: ${recError.message}`,
    };
  }

  const empIds = Array.from(new Set((records ?? []).map((r) => r.employee_id)));
  const empMap = new Map<
    string,
    { employeeCode: string; fullName: string; position: string }
  >();

  if (empIds.length > 0) {
    const { data: empRows } = await supabase
      .from("employees")
      .select("id, employee_code, full_name, position")
      .in("id", empIds);
    for (const e of empRows ?? []) {
      empMap.set(e.id, {
        employeeCode: e.employee_code,
        fullName: e.full_name,
        position: e.position,
      });
    }
  }

  const summary: AttendanceRecapSummary = { ...emptySummary };
  const rows: AttendanceRecapRow[] = (records ?? [])
    .map((r) => {
      const ses = sessionMap.get(r.session_id);
      const emp = empMap.get(r.employee_id);

      summary.total += 1;
      summary[r.status] += 1;
      summary.totalLateMinutes += r.late_minutes ?? 0;

      return {
        id: r.id,
        employeeId: r.employee_id,
        employeeCode: emp?.employeeCode ?? "-",
        employeeName: emp?.fullName ?? "Karyawan",
        position: emp?.position ?? "-",
        sessionId: r.session_id,
        sessionName: ses?.session_name ?? "Sesi Kerja",
        workDate: ses?.work_date ?? "",
        status: r.status,
        checkInAt: r.check_in_at,
        checkOutAt: r.check_out_at,
        checkInHHMM: r.check_in_at ? extractJakartaTimeHHMM(r.check_in_at) : "",
        checkOutHHMM: r.check_out_at
          ? extractJakartaTimeHHMM(r.check_out_at)
          : "",
        lateMinutes: r.late_minutes ?? 0,
        notes: r.notes,
      };
    })
    .sort((a, b) => b.workDate.localeCompare(a.workDate));

  return {
    period,
    referenceDate,
    startDate,
    endDate,
    rows,
    summary,
    employees,
  };
}

export async function listAttendanceAdjustmentsData(): Promise<{
  adjustments: AttendanceAdjustmentRow[];
  employees: { id: string; employeeCode: string; fullName: string }[];
  sessions: { id: string; sessionName: string; workDate: string }[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return { adjustments: [], employees: [], sessions: [], error: auth.error };
  }

  const supabase = await createSupabaseServerClient();

  const [adjRes, empRes, sesRes] = await Promise.all([
    supabase
      .from("attendance_adjustments")
      .select(
        "id, attendance_record_id, previous_status, new_status, previous_check_in, new_check_in, previous_check_out, new_check_out, reason, adjusted_by, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("employees")
      .select("id, employee_code, full_name")
      .eq("employment_status", "active")
      .order("employee_code", { ascending: true }),
    supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date")
      .neq("status", "cancelled")
      .order("work_date", { ascending: false })
      .limit(40),
  ]);

  if (adjRes.error) {
    return {
      adjustments: [],
      employees: [],
      sessions: [],
      error: `Gagal memuat histori koreksi: ${adjRes.error.message}`,
    };
  }

  const adjRows = adjRes.data ?? [];
  const recordIds = Array.from(
    new Set(adjRows.map((a) => a.attendance_record_id))
  );
  const adjusterIds = Array.from(new Set(adjRows.map((a) => a.adjusted_by)));

  const recordMap = new Map<
    string,
    { employee_id: string; session_id: string }
  >();
  if (recordIds.length > 0) {
    const { data: recRows } = await supabase
      .from("attendance_records")
      .select("id, employee_id, session_id")
      .in("id", recordIds);
    for (const r of recRows ?? []) {
      recordMap.set(r.id, {
        employee_id: r.employee_id,
        session_id: r.session_id,
      });
    }
  }

  const empMap = new Map(
    (empRes.data ?? []).map((e) => [
      e.id,
      { employeeCode: e.employee_code, fullName: e.full_name },
    ])
  );
  const sesMap = new Map(
    (sesRes.data ?? []).map((s) => [
      s.id,
      { sessionName: s.session_name, workDate: s.work_date },
    ])
  );

  // Pastikan karyawan/sesi lama yang tidak ada di limit juga terambil
  const missingEmpIds = Array.from(
    new Set(
      Array.from(recordMap.values())
        .map((r) => r.employee_id)
        .filter((id) => !empMap.has(id))
    )
  );
  if (missingEmpIds.length > 0) {
    const { data: extraEmps } = await supabase
      .from("employees")
      .select("id, employee_code, full_name")
      .in("id", missingEmpIds);
    for (const e of extraEmps ?? []) {
      empMap.set(e.id, {
        employeeCode: e.employee_code,
        fullName: e.full_name,
      });
    }
  }

  const missingSesIds = Array.from(
    new Set(
      Array.from(recordMap.values())
        .map((r) => r.session_id)
        .filter((id) => !sesMap.has(id))
    )
  );
  if (missingSesIds.length > 0) {
    const { data: extraSes } = await supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date")
      .in("id", missingSesIds);
    for (const s of extraSes ?? []) {
      sesMap.set(s.id, {
        sessionName: s.session_name,
        workDate: s.work_date,
      });
    }
  }

  const adjusterMap = new Map<string, string>();
  if (adjusterIds.length > 0) {
    const { data: adjusters } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", adjusterIds);
    for (const p of adjusters ?? []) {
      adjusterMap.set(p.id, p.full_name);
    }
  }

  const adjustments: AttendanceAdjustmentRow[] = adjRows.map((a) => {
    const rec = recordMap.get(a.attendance_record_id);
    const emp = rec ? empMap.get(rec.employee_id) : undefined;
    const ses = rec ? sesMap.get(rec.session_id) : undefined;
    return {
      id: a.id,
      attendanceRecordId: a.attendance_record_id,
      employeeCode: emp?.employeeCode ?? "-",
      employeeName: emp?.fullName ?? "Karyawan",
      sessionName: ses?.sessionName ?? "Sesi",
      workDate: ses?.workDate ?? "-",
      previousStatus: a.previous_status,
      newStatus: a.new_status,
      previousCheckIn: a.previous_check_in,
      newCheckIn: a.new_check_in,
      previousCheckOut: a.previous_check_out,
      newCheckOut: a.new_check_out,
      reason: a.reason,
      adjustedByName: adjusterMap.get(a.adjusted_by) ?? "Admin",
      createdAt: a.created_at,
    };
  });

  return {
    adjustments,
    employees: (empRes.data ?? []).map((e) => ({
      id: e.id,
      employeeCode: e.employee_code,
      fullName: e.full_name,
    })),
    sessions: (sesRes.data ?? []).map((s) => ({
      id: s.id,
      sessionName: s.session_name,
      workDate: s.work_date,
    })),
  };
}

export async function correctAttendanceAction(
  input: CorrectAttendanceInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = correctAttendanceSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data koreksi absensi tidak valid.";
    return { success: false, message: firstError };
  }

  const {
    employeeId,
    sessionId,
    newStatus,
    newCheckInTime,
    newCheckOutTime,
    lateMinutes,
    reason,
  } = parsed.data;

  const supabase = await createSupabaseServerClient();

  const [sessionRes, employeeRes, existingRes] = await Promise.all([
    supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date")
      .eq("id", sessionId)
      .maybeSingle(),
    supabase
      .from("employees")
      .select("id, employee_code, full_name")
      .eq("id", employeeId)
      .maybeSingle(),
    supabase
      .from("attendance_records")
      .select("*")
      .eq("employee_id", employeeId)
      .eq("session_id", sessionId)
      .maybeSingle(),
  ]);

  if (!sessionRes.data) {
    return { success: false, message: "Sesi absensi tidak ditemukan." };
  }
  if (!employeeRes.data) {
    return { success: false, message: "Data karyawan tidak ditemukan." };
  }

  const workDate = sessionRes.data.work_date;
  const newCheckInIso = newCheckInTime?.trim()
    ? combineJakartaDateTime(workDate, newCheckInTime.trim())
    : null;
  const newCheckOutIso = newCheckOutTime?.trim()
    ? combineJakartaDateTime(workDate, newCheckOutTime.trim())
    : null;

  const existing = existingRes.data;
  const prevStatus = existing ? existing.status : "none";
  const prevCheckIn = existing?.check_in_at ?? null;
  const prevCheckOut = existing?.check_out_at ?? null;

  let recordId: string;

  if (existing) {
    const { error: updErr } = await supabase
      .from("attendance_records")
      .update({
        status: newStatus,
        check_in_at: newCheckInIso,
        check_out_at: newCheckOutIso,
        late_minutes: lateMinutes,
        notes: reason,
      })
      .eq("id", existing.id);

    if (updErr) {
      return {
        success: false,
        message: `Gagal mengoreksi absensi: ${updErr.message}`,
      };
    }
    recordId = existing.id;
  } else {
    const { data: inserted, error: insErr } = await supabase
      .from("attendance_records")
      .insert({
        employee_id: employeeId,
        session_id: sessionId,
        status: newStatus,
        check_in_at: newCheckInIso,
        check_out_at: newCheckOutIso,
        late_minutes: lateMinutes,
        notes: reason,
      })
      .select("id")
      .single();

    if (insErr || !inserted) {
      return {
        success: false,
        message: `Gagal menyimpan catatan absensi: ${insErr?.message ?? "Unknown error"}`,
      };
    }
    recordId = inserted.id;
  }

  // Catat histori koreksi (wajib memiliki alasan)
  const { error: adjErr } = await supabase.from("attendance_adjustments").insert({
    attendance_record_id: recordId,
    previous_status: prevStatus,
    new_status: newStatus,
    previous_check_in: prevCheckIn,
    new_check_in: newCheckInIso,
    previous_check_out: prevCheckOut,
    new_check_out: newCheckOutIso,
    reason,
    adjusted_by: auth.user.id,
  });

  if (adjErr) {
    return {
      success: false,
      message: `Absensi diperbarui tetapi gagal mencatat histori koreksi: ${adjErr.message}`,
    };
  }

  // Catat manual event jika jam check-in atau check-out diisi/diubah
  if (newCheckInIso && newCheckInIso !== prevCheckIn) {
    await supabase.from("attendance_events").insert({
      attendance_record_id: recordId,
      event_type: "check_in",
      event_time: newCheckInIso,
      source: "manual",
      created_by: auth.user.id,
    });
  }
  if (newCheckOutIso && newCheckOutIso !== prevCheckOut) {
    await supabase.from("attendance_events").insert({
      attendance_record_id: recordId,
      event_type: "check_out",
      event_time: newCheckOutIso,
      source: "manual",
      created_by: auth.user.id,
    });
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "ATTENDANCE_CORRECTED",
    entityType: "attendance_records",
    entityId: recordId,
    oldValues: {
      status: prevStatus,
      check_in_at: prevCheckIn,
      check_out_at: prevCheckOut,
    },
    newValues: {
      status: newStatus,
      check_in_at: newCheckInIso,
      check_out_at: newCheckOutIso,
      late_minutes: lateMinutes,
      reason,
    },
    description: `Mengoreksi absensi ${employeeRes.data.employee_code} (${employeeRes.data.full_name}) pada ${sessionRes.data.session_name}: ${prevStatus} → ${newStatus}.`,
  });

  revalidatePath("/super-admin");
  revalidatePath("/admin");
  revalidatePath("/employee");
  revalidatePath("/super-admin/attendance-recap");
  revalidatePath("/admin/attendance-recap");
  revalidatePath("/super-admin/attendance-adjustments");
  revalidatePath("/admin/attendance-adjustments");
  revalidatePath("/employee/my-attendance");

  return {
    success: true,
    message: `Koreksi absensi ${employeeRes.data.full_name} berhasil disimpan.`,
  };
}
