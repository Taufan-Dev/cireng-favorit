"use server";

import { revalidatePath } from "next/cache";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";
import { getJakartaTodayDateString } from "@/lib/attendance/late-calculator";
import {
  computeEmployeePayroll,
  type DailyCalculationRow,
  type PayrollAttendanceInput,
  type PayrollDailyEarningInput,
  type PayrollDeductionInput,
  type PayrollSalaryInput,
  type WageMode,
} from "@/lib/payroll/calculator";
import {
  createPayrollDraftSchema,
  revisePayrollSchema,
  upsertDailyEarningSchema,
  type CreatePayrollDraftInput,
  type RevisePayrollInput,
  type UpsertDailyEarningInput,
} from "@/schemas/payroll";
import type { ActionResult } from "@/features/auth/actions";
import type { Json } from "@/types/database";
import type { PayrollStatus } from "@/types";

export interface PayrollListRow {
  id: string;
  periodStart: string;
  periodEnd: string;
  status: PayrollStatus;
  totalEmployees: number;
  totalBaseSalary: number;
  totalIncentive: number;
  totalDeductions: number;
  grandTotal: number;
  createdByName: string;
  publishedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface DailyEarningRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  workDate: string;
  entryType: "daily_incentive" | "daily_bonus" | "extra_earning";
  title: string;
  description: string | null;
  dailyWageOverride: number | null;
  amount: number;
  status: "pending" | "applied" | "void";
  createdByName: string;
}

export interface PayrollDetailItemView {
  id: string;
  itemType: "earning" | "deduction";
  category: string;
  title: string;
  description: string;
  quantity: number;
  unitAmount: number;
  amount: number;
}

export interface PayrollEmployeeDetailView {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  position: string;
  baseSalarySnapshot: number;
  dailyIncentiveSnapshot: number;
  eligibleDays: number;
  totalLateMinutes: number;
  totalBaseSalary: number;
  totalIncentive: number;
  totalDeductions: number;
  netSalary: number;
  dailyRows: DailyCalculationRow[];
  items: PayrollDetailItemView[];
}

export interface PayrollDetailPageData {
  payroll: PayrollListRow & {
    reviewedByName: string | null;
    publishedByName: string | null;
  };
  details: PayrollEmployeeDetailView[];
  revisions: {
    id: string;
    revisionNumber: number;
    reason: string;
    revisedByName: string;
    createdAt: string;
  }[];
}

export async function listPayrollsAndDailyEarningsData(): Promise<{
  payrolls: PayrollListRow[];
  dailyEarnings: DailyEarningRow[];
  employees: { id: string; employeeCode: string; fullName: string; position: string }[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return { payrolls: [], dailyEarnings: [], employees: [], error: auth.error };
  }

  const supabase = await createSupabaseServerClient();

  const [payrollsRes, dailyRes, empRes] = await Promise.all([
    supabase
      .from("payrolls")
      .select(
        "id, period_start, period_end, status, total_employees, total_base_salary, total_incentive, total_deductions, grand_total, created_by, published_at, notes, created_at"
      )
      .order("period_end", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("daily_earnings")
      .select(
        "id, employee_id, work_date, entry_type, title, description, daily_wage_override, amount, status, created_by"
      )
      .order("work_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("employees")
      .select("id, employee_code, full_name, position, employment_status")
      .eq("employment_status", "active")
      .order("employee_code", { ascending: true }),
  ]);

  if (payrollsRes.error) {
    return {
      payrolls: [],
      dailyEarnings: [],
      employees: [],
      error: `Gagal memuat daftar payroll: ${payrollsRes.error.message}`,
    };
  }

  const employees = (empRes.data ?? []).map((e) => ({
    id: e.id,
    employeeCode: e.employee_code,
    fullName: e.full_name,
    position: e.position,
  }));
  const empMap = new Map(employees.map((e) => [e.id, e]));

  const profileIds = Array.from(
    new Set([
      ...(payrollsRes.data ?? []).map((p) => p.created_by),
      ...(dailyRes.data ?? []).map((d) => d.created_by),
    ])
  );
  const profileMap = new Map<string, string>();
  if (profileIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIds);
    for (const p of profs ?? []) {
      profileMap.set(p.id, p.full_name);
    }
  }

  const payrolls: PayrollListRow[] = (payrollsRes.data ?? []).map((p) => ({
    id: p.id,
    periodStart: p.period_start,
    periodEnd: p.period_end,
    status: p.status,
    totalEmployees: p.total_employees,
    totalBaseSalary: Number(p.total_base_salary),
    totalIncentive: Number(p.total_incentive),
    totalDeductions: Number(p.total_deductions),
    grandTotal: Number(p.grand_total),
    createdByName: profileMap.get(p.created_by) ?? "Pengelola",
    publishedAt: p.published_at,
    notes: p.notes,
    createdAt: p.created_at,
  }));

  const dailyEarnings: DailyEarningRow[] = (dailyRes.data ?? []).map((d) => {
    const emp = empMap.get(d.employee_id);
    return {
      id: d.id,
      employeeId: d.employee_id,
      employeeCode: emp?.employeeCode ?? "-",
      employeeName: emp?.fullName ?? "Karyawan",
      workDate: d.work_date,
      entryType: d.entry_type,
      title: d.title,
      description: d.description,
      dailyWageOverride:
        d.daily_wage_override !== null ? Number(d.daily_wage_override) : null,
      amount: Number(d.amount),
      status: d.status,
      createdByName: profileMap.get(d.created_by) ?? "Pengelola",
    };
  });

  return { payrolls, dailyEarnings, employees };
}

function revalidatePayrollRoutes(payrollId?: string) {
  revalidatePath("/super-admin");
  revalidatePath("/admin");
  revalidatePath("/employee");
  revalidatePath("/super-admin/payroll");
  revalidatePath("/admin/payroll");
  revalidatePath("/employee/my-payslips");
  revalidatePath("/super-admin/my-payslips");
  revalidatePath("/admin/my-payslips");
  if (payrollId) {
    revalidatePath(`/super-admin/payroll/${payrollId}`);
    revalidatePath(`/admin/payroll/${payrollId}`);
  }
}

export async function upsertDailyEarningAction(
  input: UpsertDailyEarningInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = upsertDailyEarningSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Input penghasilan harian tidak valid.";
    return { success: false, message: firstError };
  }

  const supabase = await createSupabaseServerClient();
  const { data: emp } = await supabase
    .from("employees")
    .select("id, employee_code, full_name")
    .eq("id", parsed.data.employeeId)
    .maybeSingle();

  if (!emp) {
    return { success: false, message: "Data karyawan tidak ditemukan." };
  }

  const { data: inserted, error } = await supabase
    .from("daily_earnings")
    .insert({
      employee_id: parsed.data.employeeId,
      work_date: parsed.data.workDate,
      entry_type: parsed.data.entryType,
      title: parsed.data.title,
      description: parsed.data.description?.trim() || null,
      daily_wage_override:
        parsed.data.dailyWageOverride !== undefined &&
        parsed.data.dailyWageOverride !== null
          ? parsed.data.dailyWageOverride.toFixed(2)
          : null,
      amount: parsed.data.amount.toFixed(2),
      status: "pending",
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return {
      success: false,
      message: `Gagal mencatat insentif/tambahan: ${error?.message ?? "Unknown error"}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "DAILY_EARNING_RECORDED",
    entityType: "daily_earnings",
    entityId: inserted.id,
    newValues: {
      employee_code: emp.employee_code,
      work_date: parsed.data.workDate,
      entry_type: parsed.data.entryType,
      title: parsed.data.title,
      amount: parsed.data.amount,
      daily_wage_override: parsed.data.dailyWageOverride ?? null,
    },
    description: `Mencatat ${parsed.data.entryType} "${parsed.data.title}" (${parsed.data.amount}) untuk ${emp.employee_code} tanggal ${parsed.data.workDate}.`,
  });

  revalidatePayrollRoutes();
  return {
    success: true,
    message: `Berhasil mencatat "${parsed.data.title}" untuk ${emp.full_name}.`,
  };
}

export async function deleteDailyEarningAction(
  id: string
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("daily_earnings")
    .delete()
    .eq("id", id)
    .eq("status", "pending");

  if (error) {
    return {
      success: false,
      message: `Gagal menghapus catatan penghasilan: ${error.message}`,
    };
  }

  revalidatePayrollRoutes();
  return { success: true, message: "Catatan penghasilan pending dihapus." };
}

export async function createPayrollDraftAction(
  input: CreatePayrollDraftInput
): Promise<ActionResult<{ payrollId: string }>> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = createPayrollDraftSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Periode payroll tidak valid.";
    return { success: false, message: firstError };
  }

  const { periodStart, periodEnd, wageMode, notes } = parsed.data;
  const supabase = await createSupabaseServerClient();

  // Cegah duplikasi payroll aktif pada periode yang sama
  const { data: duplicateCheck } = await supabase
    .from("payrolls")
    .select("id, status")
    .eq("period_start", periodStart)
    .eq("period_end", periodEnd)
    .neq("status", "revised")
    .maybeSingle();

  if (duplicateCheck) {
    return {
      success: false,
      message: `Payroll untuk periode ${periodStart} s.d. ${periodEnd} sudah ada (status: ${duplicateCheck.status}).`,
    };
  }

  const [empRes, salRes, sesRes, dailyRes, dedRes] = await Promise.all([
    supabase
      .from("employees")
      .select("id, employee_code, full_name, position")
      .eq("employment_status", "active")
      .order("employee_code", { ascending: true }),
    supabase
      .from("salary_settings")
      .select(
        "employee_id, base_salary, daily_incentive, late_penalty_per_minute, effective_from, effective_until"
      )
      .order("effective_from", { ascending: false }),
    supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date")
      .gte("work_date", periodStart)
      .lte("work_date", periodEnd),
    supabase
      .from("daily_earnings")
      .select(
        "id, employee_id, work_date, entry_type, title, description, daily_wage_override, amount"
      )
      .eq("status", "pending")
      .gte("work_date", periodStart)
      .lte("work_date", periodEnd),
    supabase
      .from("deduction_entries")
      .select(
        "id, employee_id, deduction_type, title, description, amount, deduction_date, payroll_period_start, payroll_period_end"
      )
      .eq("status", "pending"),
  ]);

  const employees = empRes.data ?? [];
  if (employees.length === 0) {
    return {
      success: false,
      message: "Tidak ada karyawan aktif untuk dihitung payroll-nya.",
    };
  }

  const sessions = sesRes.data ?? [];
  const sessionIds = sessions.map((s) => s.id);
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));

  let attendanceRows: {
    employee_id: string;
    session_id: string;
    status: "present" | "late" | "absent" | "permission" | "sick";
    late_minutes: number;
    notes: string | null;
  }[] = [];

  if (sessionIds.length > 0) {
    const { data } = await supabase
      .from("attendance_records")
      .select("employee_id, session_id, status, late_minutes, notes")
      .in("session_id", sessionIds);
    attendanceRows = data ?? [];
  }

  const allSalaries = salRes.data ?? [];
  const allDaily = dailyRes.data ?? [];
  const allDeductions = (dedRes.data ?? []).filter((d) => {
    if (d.payroll_period_start && d.payroll_period_end) {
      return (
        d.payroll_period_start <= periodEnd &&
        d.payroll_period_end >= periodStart
      );
    }
    return d.deduction_date >= periodStart && d.deduction_date <= periodEnd;
  });

  const computedList = employees.map((emp) => {
    const empSalaries: PayrollSalaryInput[] = allSalaries
      .filter((s) => s.employee_id === emp.id)
      .map((s) => ({
        baseSalary: Number(s.base_salary),
        dailyIncentive: Number(s.daily_incentive),
        latePenaltyPerMinute: Number(s.late_penalty_per_minute),
        effectiveFrom: s.effective_from,
        effectiveUntil: s.effective_until,
      }));

    const empAttendances: PayrollAttendanceInput[] = attendanceRows
      .filter((a) => a.employee_id === emp.id)
      .map((a) => {
        const ses = sessionMap.get(a.session_id);
        return {
          workDate: ses?.work_date ?? "",
          sessionName: ses?.session_name ?? "Sesi Kerja",
          status: a.status,
          lateMinutes: a.late_minutes,
          notes: a.notes,
        };
      })
      .filter((a) => Boolean(a.workDate));

    const empDaily: PayrollDailyEarningInput[] = allDaily
      .filter((d) => d.employee_id === emp.id)
      .map((d) => ({
        id: d.id,
        workDate: d.work_date,
        entryType: d.entry_type,
        title: d.title,
        description: d.description,
        dailyWageOverride:
          d.daily_wage_override !== null ? Number(d.daily_wage_override) : null,
        amount: Number(d.amount),
      }));

    const empDeductions: PayrollDeductionInput[] = allDeductions
      .filter((d) => d.employee_id === emp.id)
      .map((d) => ({
        id: d.id,
        deductionType: d.deduction_type,
        title: d.title,
        description: d.description,
        amount: Number(d.amount),
        deductionDate: d.deduction_date,
      }));

    return computeEmployeePayroll({
      employeeId: emp.id,
      periodStart,
      periodEnd,
      wageMode: wageMode as WageMode,
      salarySettings: empSalaries,
      attendances: empAttendances,
      dailyEarnings: empDaily,
      deductions: empDeductions,
    });
  });

  const totalBaseSalary = computedList.reduce(
    (acc, c) => acc + c.totalBaseSalary,
    0
  );
  const totalIncentive = computedList.reduce(
    (acc, c) => acc + c.totalIncentive,
    0
  );
  const totalDeductions = computedList.reduce(
    (acc, c) => acc + c.totalDeductions,
    0
  );
  const grandTotal = totalBaseSalary + totalIncentive - totalDeductions;

  const { data: payrollHeader, error: headerErr } = await supabase
    .from("payrolls")
    .insert({
      period_start: periodStart,
      period_end: periodEnd,
      status: "draft",
      total_employees: computedList.length,
      total_base_salary: totalBaseSalary.toFixed(2),
      total_incentive: totalIncentive.toFixed(2),
      total_deductions: totalDeductions.toFixed(2),
      grand_total: grandTotal.toFixed(2),
      created_by: auth.user.id,
      notes: notes?.trim() || null,
    })
    .select("id")
    .single();

  if (headerErr || !payrollHeader) {
    return {
      success: false,
      message: `Gagal membuat draft payroll: ${headerErr?.message ?? "Unknown error"}`,
    };
  }

  for (const comp of computedList) {
    const snapshotJson: Json = {
      wageMode,
      periodStart,
      periodEnd,
      dailyRows: comp.dailyRows as unknown as Json,
      consumedDailyEarningIds: comp.consumedDailyEarningIds,
      consumedDeductionIds: comp.consumedDeductionIds,
    };

    const { data: detailRow, error: detailErr } = await supabase
      .from("payroll_details")
      .insert({
        payroll_id: payrollHeader.id,
        employee_id: comp.employeeId,
        base_salary_snapshot: comp.baseSalarySnapshot.toFixed(2),
        daily_incentive_snapshot: comp.dailyIncentiveSnapshot.toFixed(2),
        eligible_days: comp.eligibleDays,
        total_late_minutes: comp.totalLateMinutes,
        total_base_salary: comp.totalBaseSalary.toFixed(2),
        total_incentive: comp.totalIncentive.toFixed(2),
        total_deductions: comp.totalDeductions.toFixed(2),
        net_salary: comp.netSalary.toFixed(2),
        calculation_snapshot: snapshotJson,
      })
      .select("id")
      .single();

    if (detailErr || !detailRow) {
      return {
        success: false,
        message: `Draft dibuat tetapi gagal menyimpan detail karyawan: ${detailErr?.message}`,
      };
    }

    if (comp.items.length > 0) {
      const itemsInsert = comp.items.map((item) => ({
        payroll_detail_id: detailRow.id,
        deduction_entry_id: item.deductionEntryId,
        item_type: item.itemType,
        category: item.category,
        title: item.title,
        description: item.description,
        quantity: item.quantity.toFixed(2),
        unit_amount: item.unitAmount.toFixed(2),
        amount: item.amount.toFixed(2),
      }));

      const { error: itemErr } = await supabase
        .from("payroll_items")
        .insert(itemsInsert);

      if (itemErr) {
        return {
          success: false,
          message: `Gagal menyimpan rincian item payroll: ${itemErr.message}`,
        };
      }
    }
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "PAYROLL_DRAFT_CREATED",
    entityType: "payrolls",
    entityId: payrollHeader.id,
    newValues: {
      period_start: periodStart,
      period_end: periodEnd,
      wage_mode: wageMode,
      total_employees: computedList.length,
      grand_total: grandTotal,
    },
    description: `Membuat draft payroll periode ${periodStart} s.d. ${periodEnd} untuk ${computedList.length} karyawan.`,
  });

  revalidatePayrollRoutes(payrollHeader.id);
  return {
    success: true,
    message: `Draft payroll ${periodStart} s.d. ${periodEnd} berhasil dihitung (${computedList.length} karyawan).`,
    data: { payrollId: payrollHeader.id },
  };
}

export async function getPayrollDetailData(payrollId: string): Promise<{
  data: PayrollDetailPageData | null;
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { data: null, error: auth.error };

  const supabase = await createSupabaseServerClient();

  const { data: payroll, error: payErr } = await supabase
    .from("payrolls")
    .select("*")
    .eq("id", payrollId)
    .maybeSingle();

  if (payErr || !payroll) {
    return { data: null, error: "Data payroll tidak ditemukan." };
  }

  const [detailsRes, revRes] = await Promise.all([
    supabase
      .from("payroll_details")
      .select("*")
      .eq("payroll_id", payrollId)
      .order("created_at", { ascending: true }),
    supabase
      .from("payroll_revisions")
      .select("id, revision_number, reason, revised_by, created_at")
      .eq("payroll_id", payrollId)
      .order("revision_number", { ascending: false }),
  ]);

  const detailsRows = detailsRes.data ?? [];
  const detailIds = detailsRows.map((d) => d.id);
  const empIds = detailsRows.map((d) => d.employee_id);

  const [empRes, itemsRes] = await Promise.all([
    empIds.length > 0
      ? supabase
          .from("employees")
          .select("id, employee_code, full_name, position")
          .in("id", empIds)
      : Promise.resolve({ data: [] }),
    detailIds.length > 0
      ? supabase
          .from("payroll_items")
          .select("*")
          .in("payroll_detail_id", detailIds)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  const profileIds = Array.from(
    new Set(
      [
        payroll.created_by,
        payroll.reviewed_by,
        payroll.published_by,
        ...(revRes.data ?? []).map((r) => r.revised_by),
      ].filter(Boolean) as string[]
    )
  );
  const profileMap = new Map<string, string>();
  if (profileIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIds);
    for (const p of profs ?? []) {
      profileMap.set(p.id, p.full_name);
    }
  }

  const empMap = new Map((empRes.data ?? []).map((e) => [e.id, e]));
  const itemsByDetail = new Map<string, PayrollDetailItemView[]>();

  for (const it of itemsRes.data ?? []) {
    const arr = itemsByDetail.get(it.payroll_detail_id) ?? [];
    arr.push({
      id: it.id,
      itemType: it.item_type,
      category: it.category,
      title: it.title,
      description: it.description,
      quantity: Number(it.quantity),
      unitAmount: Number(it.unit_amount),
      amount: Number(it.amount),
    });
    itemsByDetail.set(it.payroll_detail_id, arr);
  }

  const details: PayrollEmployeeDetailView[] = detailsRows.map((d) => {
    const emp = empMap.get(d.employee_id);
    const snap = (d.calculation_snapshot ?? {}) as {
      dailyRows?: DailyCalculationRow[];
    };
    return {
      id: d.id,
      employeeId: d.employee_id,
      employeeCode: emp?.employee_code ?? "-",
      employeeName: emp?.full_name ?? "Karyawan",
      position: emp?.position ?? "-",
      baseSalarySnapshot: Number(d.base_salary_snapshot),
      dailyIncentiveSnapshot: Number(d.daily_incentive_snapshot),
      eligibleDays: d.eligible_days,
      totalLateMinutes: d.total_late_minutes,
      totalBaseSalary: Number(d.total_base_salary),
      totalIncentive: Number(d.total_incentive),
      totalDeductions: Number(d.total_deductions),
      netSalary: Number(d.net_salary),
      dailyRows: Array.isArray(snap.dailyRows) ? snap.dailyRows : [],
      items: itemsByDetail.get(d.id) ?? [],
    };
  });

  return {
    data: {
      payroll: {
        id: payroll.id,
        periodStart: payroll.period_start,
        periodEnd: payroll.period_end,
        status: payroll.status,
        totalEmployees: payroll.total_employees,
        totalBaseSalary: Number(payroll.total_base_salary),
        totalIncentive: Number(payroll.total_incentive),
        totalDeductions: Number(payroll.total_deductions),
        grandTotal: Number(payroll.grand_total),
        createdByName: profileMap.get(payroll.created_by) ?? "Pengelola",
        reviewedByName: payroll.reviewed_by
          ? profileMap.get(payroll.reviewed_by) ?? "Reviewer"
          : null,
        publishedByName: payroll.published_by
          ? profileMap.get(payroll.published_by) ?? "Publisher"
          : null,
        publishedAt: payroll.published_at,
        notes: payroll.notes,
        createdAt: payroll.created_at,
      },
      details,
      revisions: (revRes.data ?? []).map((r) => ({
        id: r.id,
        revisionNumber: r.revision_number,
        reason: r.reason,
        revisedByName: profileMap.get(r.revised_by) ?? "Super Admin",
        createdAt: r.created_at,
      })),
    },
  };
}

export async function reviewPayrollAction(
  payrollId: string
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const supabase = await createSupabaseServerClient();
  const { data: payroll } = await supabase
    .from("payrolls")
    .select("id, status, period_start, period_end")
    .eq("id", payrollId)
    .maybeSingle();

  if (!payroll) return { success: false, message: "Payroll tidak ditemukan." };
  if (payroll.status !== "draft") {
    return {
      success: false,
      message: `Hanya payroll berstatus "draft" yang dapat ditandai reviewed.`,
    };
  }

  const { error } = await supabase
    .from("payrolls")
    .update({ status: "reviewed", reviewed_by: auth.user.id })
    .eq("id", payrollId);

  if (error) {
    return { success: false, message: `Gagal review payroll: ${error.message}` };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "PAYROLL_REVIEWED",
    entityType: "payrolls",
    entityId: payrollId,
    oldValues: { status: "draft" },
    newValues: { status: "reviewed" },
    description: `Meninjau (review) payroll periode ${payroll.period_start} s.d. ${payroll.period_end}.`,
  });

  revalidatePayrollRoutes(payrollId);
  return { success: true, message: "Payroll berhasil ditandai Reviewed." };
}

export async function publishPayrollAction(
  payrollId: string
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const supabase = await createSupabaseServerClient();
  const { data: payroll } = await supabase
    .from("payrolls")
    .select("id, status, period_start, period_end")
    .eq("id", payrollId)
    .maybeSingle();

  if (!payroll) return { success: false, message: "Payroll tidak ditemukan." };
  if (payroll.status !== "draft" && payroll.status !== "reviewed") {
    return {
      success: false,
      message: `Payroll berstatus "${payroll.status}" tidak dapat diterbitkan.`,
    };
  }

  const { data: details } = await supabase
    .from("payroll_details")
    .select("id, calculation_snapshot")
    .eq("payroll_id", payrollId);

  const detailList = details ?? [];
  const consumedDailyIds: string[] = [];
  const consumedDedIds: string[] = [];

  for (const d of detailList) {
    const snap = (d.calculation_snapshot ?? {}) as {
      consumedDailyEarningIds?: string[];
      consumedDeductionIds?: string[];
    };
    if (Array.isArray(snap.consumedDailyEarningIds)) {
      consumedDailyIds.push(...snap.consumedDailyEarningIds);
    }
    if (Array.isArray(snap.consumedDeductionIds)) {
      consumedDedIds.push(...snap.consumedDeductionIds);
    }
  }

  const nowIso = new Date().toISOString();
  const { error: pubErr } = await supabase
    .from("payrolls")
    .update({
      status: "published",
      published_by: auth.user.id,
      published_at: nowIso,
    })
    .eq("id", payrollId);

  if (pubErr) {
    return {
      success: false,
      message: `Gagal menerbitkan payroll: ${pubErr.message}`,
    };
  }

  if (consumedDedIds.length > 0) {
    await supabase
      .from("deduction_entries")
      .update({ status: "applied" })
      .in("id", Array.from(new Set(consumedDedIds)))
      .eq("status", "pending");
  }

  if (consumedDailyIds.length > 0) {
    await supabase
      .from("daily_earnings")
      .update({ status: "applied" })
      .in("id", Array.from(new Set(consumedDailyIds)))
      .eq("status", "pending");
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "PAYROLL_PUBLISHED",
    entityType: "payrolls",
    entityId: payrollId,
    oldValues: { status: payroll.status },
    newValues: { status: "published", published_at: nowIso },
    description: `Menerbitkan (publish) payroll periode ${payroll.period_start} s.d. ${payroll.period_end}.`,
  });

  revalidatePayrollRoutes(payrollId);
  return {
    success: true,
    message: "Payroll berhasil diterbitkan! Slip gaji kini dapat diakses karyawan.",
  };
}

export async function revisePayrollAction(
  input: RevisePayrollInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = revisePayrollSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Alasan revisi wajib diisi.";
    return { success: false, message: firstError };
  }

  const supabase = await createSupabaseServerClient();
  const { data: payroll } = await supabase
    .from("payrolls")
    .select("*")
    .eq("id", parsed.data.payrollId)
    .maybeSingle();

  if (!payroll) return { success: false, message: "Payroll tidak ditemukan." };
  if (payroll.status !== "published" && payroll.status !== "revised") {
    return {
      success: false,
      message: "Revisi resmi hanya berlaku untuk payroll yang sudah published.",
    };
  }

  const { count } = await supabase
    .from("payroll_revisions")
    .select("id", { count: "exact", head: true })
    .eq("payroll_id", payroll.id);

  const nextRevNumber = (count ?? 0) + 1;

  const { error: revErr } = await supabase.from("payroll_revisions").insert({
    payroll_id: payroll.id,
    revision_number: nextRevNumber,
    reason: parsed.data.reason,
    previous_snapshot: {
      status: payroll.status,
      grand_total: Number(payroll.grand_total),
      published_at: payroll.published_at,
    },
    revised_by: auth.user.id,
  });

  if (revErr) {
    return {
      success: false,
      message: `Gagal mencatat revisi payroll: ${revErr.message}`,
    };
  }

  await supabase
    .from("payrolls")
    .update({ status: "revised" })
    .eq("id", payroll.id);

  await recordAuditLog({
    userId: auth.user.id,
    action: "PAYROLL_REVISED",
    entityType: "payrolls",
    entityId: payroll.id,
    oldValues: { status: payroll.status },
    newValues: {
      status: "revised",
      revision_number: nextRevNumber,
      reason: parsed.data.reason,
    },
    description: `Membuat revisi #${nextRevNumber} untuk payroll ${payroll.period_start} s.d. ${payroll.period_end}: ${parsed.data.reason}.`,
  });

  revalidatePayrollRoutes(payroll.id);
  return {
    success: true,
    message: `Revisi #${nextRevNumber} berhasil dicatat. Anda dapat membuat draft ulang untuk periode ini bila diperlukan.`,
  };
}

export async function getEmployeePayslipsData(): Promise<{
  runningEstimate: {
    periodStart: string;
    periodEnd: string;
    eligibleDays: number;
    totalBaseSalary: number;
    totalIncentive: number;
    totalDeductions: number;
    netSalary: number;
    dailyRows: DailyCalculationRow[];
  } | null;
  publishedPayslips: {
    payrollId: string;
    periodStart: string;
    periodEnd: string;
    status: PayrollStatus;
    publishedAt: string | null;
    detail: PayrollEmployeeDetailView;
  }[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin", "employee"]);
  if (!auth.ok) {
    return { runningEstimate: null, publishedPayslips: [], error: auth.error };
  }

  const employeeId = auth.user.employee?.id;
  if (!employeeId) {
    return {
      runningEstimate: null,
      publishedPayslips: [],
      error: "Akun Anda belum terhubung dengan data karyawan.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const today = getJakartaTodayDateString();
  const [y, m] = today.split("-");
  const monthStart = `${y}-${m}-01`;

  const [salRes, sesRes, dailyRes, dedRes, publishedDetailsRes] =
    await Promise.all([
      supabase
        .from("salary_settings")
        .select(
          "base_salary, daily_incentive, late_penalty_per_minute, effective_from, effective_until"
        )
        .eq("employee_id", employeeId)
        .order("effective_from", { ascending: false }),
      supabase
        .from("attendance_sessions")
        .select("id, session_name, work_date")
        .gte("work_date", monthStart)
        .lte("work_date", today),
      supabase
        .from("daily_earnings")
        .select(
          "id, work_date, entry_type, title, description, daily_wage_override, amount"
        )
        .eq("employee_id", employeeId)
        .eq("status", "pending")
        .gte("work_date", monthStart)
        .lte("work_date", today),
      supabase
        .from("deduction_entries")
        .select(
          "id, deduction_type, title, description, amount, deduction_date"
        )
        .eq("employee_id", employeeId)
        .eq("status", "pending")
        .gte("deduction_date", monthStart)
        .lte("deduction_date", today),
      supabase
        .from("payroll_details")
        .select("*")
        .eq("employee_id", employeeId)
        .order("created_at", { ascending: false }),
    ]);

  // Hitung gaji berjalan bulan ini sampai hari ini
  const sessions = sesRes.data ?? [];
  const sesIds = sessions.map((s) => s.id);
  const sesMap = new Map(sessions.map((s) => [s.id, s]));

  let attRows: {
    session_id: string;
    status: "present" | "late" | "absent" | "permission" | "sick";
    late_minutes: number;
    notes: string | null;
  }[] = [];

  if (sesIds.length > 0) {
    const { data } = await supabase
      .from("attendance_records")
      .select("session_id, status, late_minutes, notes")
      .eq("employee_id", employeeId)
      .in("session_id", sesIds);
    attRows = data ?? [];
  }

  const computedRunning = computeEmployeePayroll({
    employeeId,
    periodStart: monthStart,
    periodEnd: today,
    wageMode: "daily",
    salarySettings: (salRes.data ?? []).map((s) => ({
      baseSalary: Number(s.base_salary),
      dailyIncentive: Number(s.daily_incentive),
      latePenaltyPerMinute: Number(s.late_penalty_per_minute),
      effectiveFrom: s.effective_from,
      effectiveUntil: s.effective_until,
    })),
    attendances: attRows
      .map((a) => {
        const ses = sesMap.get(a.session_id);
        return {
          workDate: ses?.work_date ?? "",
          sessionName: ses?.session_name ?? "Sesi Kerja",
          status: a.status,
          lateMinutes: a.late_minutes,
          notes: a.notes,
        };
      })
      .filter((a) => Boolean(a.workDate)),
    dailyEarnings: (dailyRes.data ?? []).map((d) => ({
      id: d.id,
      workDate: d.work_date,
      entryType: d.entry_type,
      title: d.title,
      description: d.description,
      dailyWageOverride:
        d.daily_wage_override !== null ? Number(d.daily_wage_override) : null,
      amount: Number(d.amount),
    })),
    deductions: (dedRes.data ?? []).map((d) => ({
      id: d.id,
      deductionType: d.deduction_type,
      title: d.title,
      description: d.description,
      amount: Number(d.amount),
      deductionDate: d.deduction_date,
    })),
  });

  // Ambil slip gaji published
  const rawDetails = publishedDetailsRes.data ?? [];
  const payrollIds = Array.from(new Set(rawDetails.map((d) => d.payroll_id)));
  const detailIds = rawDetails.map((d) => d.id);

  const [payrollsRes, itemsRes] = await Promise.all([
    payrollIds.length > 0
      ? supabase
          .from("payrolls")
          .select("id, period_start, period_end, status, published_at")
          .in("id", payrollIds)
          .in("status", ["published", "revised"])
          .order("period_end", { ascending: false })
      : Promise.resolve({ data: [] }),
    detailIds.length > 0
      ? supabase
          .from("payroll_items")
          .select("*")
          .in("payroll_detail_id", detailIds)
      : Promise.resolve({ data: [] }),
  ]);

  const payrollMap = new Map((payrollsRes.data ?? []).map((p) => [p.id, p]));
  const itemsByDetail = new Map<string, PayrollDetailItemView[]>();
  for (const it of itemsRes.data ?? []) {
    const arr = itemsByDetail.get(it.payroll_detail_id) ?? [];
    arr.push({
      id: it.id,
      itemType: it.item_type,
      category: it.category,
      title: it.title,
      description: it.description,
      quantity: Number(it.quantity),
      unitAmount: Number(it.unit_amount),
      amount: Number(it.amount),
    });
    itemsByDetail.set(it.payroll_detail_id, arr);
  }

  const publishedPayslips = rawDetails
    .filter((d) => payrollMap.has(d.payroll_id))
    .map((d) => {
      const p = payrollMap.get(d.payroll_id)!;
      const snap = (d.calculation_snapshot ?? {}) as {
        dailyRows?: DailyCalculationRow[];
      };
      return {
        payrollId: p.id,
        periodStart: p.period_start,
        periodEnd: p.period_end,
        status: p.status,
        publishedAt: p.published_at,
        detail: {
          id: d.id,
          employeeId: d.employee_id,
          employeeCode: auth.user.employee?.employeeCode ?? "-",
          employeeName: auth.user.fullName,
          position: auth.user.employee?.position ?? "-",
          baseSalarySnapshot: Number(d.base_salary_snapshot),
          dailyIncentiveSnapshot: Number(d.daily_incentive_snapshot),
          eligibleDays: d.eligible_days,
          totalLateMinutes: d.total_late_minutes,
          totalBaseSalary: Number(d.total_base_salary),
          totalIncentive: Number(d.total_incentive),
          totalDeductions: Number(d.total_deductions),
          netSalary: Number(d.net_salary),
          dailyRows: Array.isArray(snap.dailyRows) ? snap.dailyRows : [],
          items: itemsByDetail.get(d.id) ?? [],
        },
      };
    });

  return {
    runningEstimate: {
      periodStart: monthStart,
      periodEnd: today,
      eligibleDays: computedRunning.eligibleDays,
      totalBaseSalary: computedRunning.totalBaseSalary,
      totalIncentive: computedRunning.totalIncentive,
      totalDeductions: computedRunning.totalDeductions,
      netSalary: computedRunning.netSalary,
      dailyRows: computedRunning.dailyRows,
    },
    publishedPayslips,
  };
}
