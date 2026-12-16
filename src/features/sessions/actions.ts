"use server";

import { revalidatePath } from "next/cache";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";
import {
  canEditSession,
  canTransitionSessionStatus,
  extractJakartaTimeHHMM,
  validateSessionTimeBounds,
} from "@/lib/attendance/session-rules";
import {
  createSessionSchema,
  transitionSessionSchema,
  updateSessionSchema,
  upsertEmployeeScheduleSchema,
  type CreateSessionInput,
  type TransitionSessionInput,
  type UpdateSessionInput,
  type UpsertEmployeeScheduleInput,
} from "@/schemas/sessions";
import type { ActionResult } from "@/features/auth/actions";
import type { AttendanceSessionStatus } from "@/types";

export interface SessionListRow {
  id: string;
  sessionName: string;
  workDate: string;
  startTime: string;
  endTime: string;
  checkInDeadline: string;
  startTimeHHMM: string;
  endTimeHHMM: string;
  checkInDeadlineHHMM: string;
  status: AttendanceSessionStatus;
  createdByName: string;
  openedAt: string | null;
  closedAt: string | null;
  attendanceCount: number;
  createdAt: string;
}

export interface EmployeeScheduleRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  dayOfWeek: number;
  shiftStart: string;
  shiftEnd: string;
  graceMinutes: number;
  isActive: boolean;
}

export interface SessionEmployeeOption {
  id: string;
  employeeCode: string;
  fullName: string;
  position: string;
}

export async function listAttendanceSessionsData(): Promise<{
  sessions: SessionListRow[];
  schedules: EmployeeScheduleRow[];
  employees: SessionEmployeeOption[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return { sessions: [], schedules: [], employees: [], error: auth.error };
  }

  const supabase = await createSupabaseServerClient();

  const [sessionsRes, recordsRes, schedulesRes, employeesRes] =
    await Promise.all([
      supabase
        .from("attendance_sessions")
        .select(
          "id, session_name, work_date, start_time, end_time, check_in_deadline, status, created_by, opened_at, closed_at, created_at"
        )
        .order("work_date", { ascending: false })
        .order("start_time", { ascending: false }),
      supabase.from("attendance_records").select("session_id"),
      supabase
        .from("employee_schedules")
        .select(
          "id, employee_id, day_of_week, shift_start, shift_end, grace_minutes, is_active"
        )
        .order("day_of_week", { ascending: true }),
      supabase
        .from("employees")
        .select("id, employee_code, full_name, position, employment_status")
        .eq("employment_status", "active")
        .order("employee_code", { ascending: true }),
    ]);

  if (sessionsRes.error) {
    return {
      sessions: [],
      schedules: [],
      employees: [],
      error: `Gagal memuat sesi absensi: ${sessionsRes.error.message}`,
    };
  }

  const rawSessions = sessionsRes.data ?? [];
  const creatorIds = Array.from(new Set(rawSessions.map((s) => s.created_by)));
  const creatorMap = new Map<string, string>();
  if (creatorIds.length > 0) {
    const { data: creators } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", creatorIds);
    for (const c of creators ?? []) {
      creatorMap.set(c.id, c.full_name);
    }
  }

  const countBySession = new Map<string, number>();
  for (const r of recordsRes.data ?? []) {
    countBySession.set(
      r.session_id,
      (countBySession.get(r.session_id) ?? 0) + 1
    );
  }

  const employees: SessionEmployeeOption[] = (employeesRes.data ?? []).map(
    (e) => ({
      id: e.id,
      employeeCode: e.employee_code,
      fullName: e.full_name,
      position: e.position,
    })
  );
  const empMap = new Map(employees.map((e) => [e.id, e]));

  const sessions: SessionListRow[] = rawSessions.map((s) => ({
    id: s.id,
    sessionName: s.session_name,
    workDate: s.work_date,
    startTime: s.start_time,
    endTime: s.end_time,
    checkInDeadline: s.check_in_deadline,
    startTimeHHMM: extractJakartaTimeHHMM(s.start_time),
    endTimeHHMM: extractJakartaTimeHHMM(s.end_time),
    checkInDeadlineHHMM: extractJakartaTimeHHMM(s.check_in_deadline),
    status: s.status,
    createdByName: creatorMap.get(s.created_by) ?? "Admin",
    openedAt: s.opened_at,
    closedAt: s.closed_at,
    attendanceCount: countBySession.get(s.id) ?? 0,
    createdAt: s.created_at,
  }));

  const schedules: EmployeeScheduleRow[] = (schedulesRes.data ?? []).map((sc) => {
    const emp = empMap.get(sc.employee_id);
    return {
      id: sc.id,
      employeeId: sc.employee_id,
      employeeCode: emp?.employeeCode ?? "-",
      employeeName: emp?.fullName ?? "Karyawan",
      dayOfWeek: sc.day_of_week,
      shiftStart: sc.shift_start.slice(0, 5),
      shiftEnd: sc.shift_end.slice(0, 5),
      graceMinutes: sc.grace_minutes,
      isActive: sc.is_active,
    };
  });

  return { sessions, schedules, employees };
}

function revalidateSessionRoutes() {
  revalidatePath("/super-admin");
  revalidatePath("/admin");
  revalidatePath("/super-admin/attendance-sessions");
  revalidatePath("/admin/attendance-sessions");
  revalidatePath("/super-admin/qr-display");
  revalidatePath("/admin/qr-display");
}

export async function createAttendanceSessionAction(
  input: CreateSessionInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = createSessionSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data sesi absensi tidak valid.";
    return { success: false, message: firstError };
  }

  const timeBounds = validateSessionTimeBounds({
    workDate: parsed.data.workDate,
    startTimeHHMM: parsed.data.startTime,
    endTimeHHMM: parsed.data.endTime,
    checkInDeadlineHHMM: parsed.data.checkInDeadline,
  });

  if (!timeBounds.ok) {
    return { success: false, message: timeBounds.reason };
  }

  const supabase = await createSupabaseServerClient();
  const { data: inserted, error } = await supabase
    .from("attendance_sessions")
    .insert({
      session_name: parsed.data.sessionName,
      work_date: parsed.data.workDate,
      start_time: timeBounds.startIso,
      end_time: timeBounds.endIso,
      check_in_deadline: timeBounds.deadlineIso,
      status: "scheduled",
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return {
      success: false,
      message: `Gagal membuat sesi absensi: ${error?.message ?? "Unknown error"}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "SESSION_CREATED",
    entityType: "attendance_sessions",
    entityId: inserted.id,
    newValues: {
      session_name: parsed.data.sessionName,
      work_date: parsed.data.workDate,
      start_time: timeBounds.startIso,
      end_time: timeBounds.endIso,
      check_in_deadline: timeBounds.deadlineIso,
      status: "scheduled",
    },
    description: `Membuat sesi absensi "${parsed.data.sessionName}" tanggal ${parsed.data.workDate}.`,
  });

  revalidateSessionRoutes();
  return {
    success: true,
    message: `Sesi "${parsed.data.sessionName}" berhasil dibuat (status: Scheduled).`,
    data: { id: inserted.id },
  };
}

export async function updateAttendanceSessionAction(
  input: UpdateSessionInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = updateSessionSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data pembaruan sesi tidak valid.";
    return { success: false, message: firstError };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: fetchError } = await supabase
    .from("attendance_sessions")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { success: false, message: "Sesi absensi tidak ditemukan." };
  }

  if (!canEditSession(existing.status)) {
    return {
      success: false,
      message: `Sesi berstatus "${existing.status}" tidak dapat diubah.`,
    };
  }

  const timeBounds = validateSessionTimeBounds({
    workDate: parsed.data.workDate,
    startTimeHHMM: parsed.data.startTime,
    endTimeHHMM: parsed.data.endTime,
    checkInDeadlineHHMM: parsed.data.checkInDeadline,
  });

  if (!timeBounds.ok) {
    return { success: false, message: timeBounds.reason };
  }

  const { error } = await supabase
    .from("attendance_sessions")
    .update({
      session_name: parsed.data.sessionName,
      work_date: parsed.data.workDate,
      start_time: timeBounds.startIso,
      end_time: timeBounds.endIso,
      check_in_deadline: timeBounds.deadlineIso,
    })
    .eq("id", existing.id);

  if (error) {
    return {
      success: false,
      message: `Gagal memperbarui sesi: ${error.message}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "SESSION_UPDATED",
    entityType: "attendance_sessions",
    entityId: existing.id,
    oldValues: {
      session_name: existing.session_name,
      work_date: existing.work_date,
      start_time: existing.start_time,
      end_time: existing.end_time,
      check_in_deadline: existing.check_in_deadline,
    },
    newValues: {
      session_name: parsed.data.sessionName,
      work_date: parsed.data.workDate,
      start_time: timeBounds.startIso,
      end_time: timeBounds.endIso,
      check_in_deadline: timeBounds.deadlineIso,
    },
    description: `Memperbarui jadwal sesi "${parsed.data.sessionName}" (${parsed.data.workDate}).`,
  });

  revalidateSessionRoutes();
  return {
    success: true,
    message: `Jadwal sesi "${parsed.data.sessionName}" berhasil diperbarui.`,
  };
}

export async function transitionAttendanceSessionStatusAction(
  input: TransitionSessionInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = transitionSessionSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Permintaan perubahan status sesi tidak valid.";
    return { success: false, message: firstError };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: fetchError } = await supabase
    .from("attendance_sessions")
    .select("id, session_name, status")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { success: false, message: "Sesi absensi tidak ditemukan." };
  }

  if (!canTransitionSessionStatus(existing.status, parsed.data.targetStatus)) {
    return {
      success: false,
      message: `Transisi status dari "${existing.status}" ke "${parsed.data.targetStatus}" tidak diizinkan.`,
    };
  }

  const nowIso = new Date().toISOString();
  const updatePayload: {
    status: AttendanceSessionStatus;
    opened_at?: string;
    closed_at?: string;
  } = {
    status: parsed.data.targetStatus,
  };

  if (parsed.data.targetStatus === "open") {
    updatePayload.opened_at = nowIso;
  } else if (
    parsed.data.targetStatus === "closed" ||
    parsed.data.targetStatus === "cancelled"
  ) {
    updatePayload.closed_at = nowIso;
  }

  const { error } = await supabase
    .from("attendance_sessions")
    .update(updatePayload)
    .eq("id", existing.id);

  if (error) {
    return {
      success: false,
      message: `Gagal mengubah status sesi: ${error.message}`,
    };
  }

  const actionName =
    parsed.data.targetStatus === "open"
      ? "SESSION_OPENED"
      : parsed.data.targetStatus === "closed"
      ? "SESSION_CLOSED"
      : "SESSION_CANCELLED";

  await recordAuditLog({
    userId: auth.user.id,
    action: actionName,
    entityType: "attendance_sessions",
    entityId: existing.id,
    oldValues: { status: existing.status },
    newValues: {
      status: parsed.data.targetStatus,
      reason: parsed.data.reason ?? null,
    },
    description: `Mengubah status sesi "${existing.session_name}" menjadi ${parsed.data.targetStatus}${
      parsed.data.reason ? ` (${parsed.data.reason})` : ""
    }.`,
  });

  revalidateSessionRoutes();
  const label =
    parsed.data.targetStatus === "open"
      ? "dibuka (QR aktif)"
      : parsed.data.targetStatus === "closed"
      ? "ditutup"
      : "dibatalkan";

  return {
    success: true,
    message: `Sesi "${existing.session_name}" berhasil ${label}.`,
  };
}

export async function upsertEmployeeScheduleAction(
  input: UpsertEmployeeScheduleInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = upsertEmployeeScheduleSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data jadwal karyawan tidak valid.";
    return { success: false, message: firstError };
  }

  const supabase = await createSupabaseServerClient();
  const { data: emp } = await supabase
    .from("employees")
    .select("id, employee_code, full_name")
    .eq("id", parsed.data.employeeId)
    .maybeSingle();

  if (!emp) {
    return { success: false, message: "Karyawan tidak ditemukan." };
  }

  const { error } = await supabase.from("employee_schedules").upsert(
    {
      employee_id: parsed.data.employeeId,
      day_of_week: parsed.data.dayOfWeek,
      shift_start: `${parsed.data.shiftStart}:00`,
      shift_end: `${parsed.data.shiftEnd}:00`,
      grace_minutes: parsed.data.graceMinutes,
      is_active: parsed.data.isActive,
    },
    { onConflict: "employee_id,day_of_week" }
  );

  if (error) {
    return {
      success: false,
      message: `Gagal menyimpan jadwal karyawan: ${error.message}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "EMPLOYEE_SCHEDULE_UPDATED",
    entityType: "employee_schedules",
    entityId: parsed.data.employeeId,
    newValues: {
      employee_code: emp.employee_code,
      day_of_week: parsed.data.dayOfWeek,
      shift_start: parsed.data.shiftStart,
      shift_end: parsed.data.shiftEnd,
      grace_minutes: parsed.data.graceMinutes,
      is_active: parsed.data.isActive,
    },
    description: `Mengatur jadwal kerja ${emp.employee_code} (${emp.full_name}) untuk hari ke-${parsed.data.dayOfWeek}.`,
  });

  revalidateSessionRoutes();
  return {
    success: true,
    message: `Jadwal kerja untuk ${emp.full_name} berhasil disimpan.`,
  };
}

export async function deleteEmployeeScheduleAction(
  scheduleId: string
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("employee_schedules")
    .delete()
    .eq("id", scheduleId);

  if (error) {
    return {
      success: false,
      message: `Gagal menghapus jadwal: ${error.message}`,
    };
  }

  revalidateSessionRoutes();
  return { success: true, message: "Jadwal kerja karyawan berhasil dihapus." };
}
