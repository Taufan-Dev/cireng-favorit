"use server";

import { revalidatePath } from "next/cache";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";
import { canModifyDeduction } from "@/lib/salary/effective-dates";
import {
  createDeductionSchema,
  updateDeductionSchema,
  voidDeductionSchema,
  type CreateDeductionInput,
  type UpdateDeductionInput,
  type VoidDeductionInput,
} from "@/schemas/deductions";
import type { ActionResult } from "@/features/auth/actions";
import type { DeductionStatus, DeductionType } from "@/types";

export interface DeductionRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  deductionType: DeductionType;
  title: string;
  description: string;
  amount: number;
  deductionDate: string;
  payrollPeriodStart: string | null;
  payrollPeriodEnd: string | null;
  status: DeductionStatus;
  createdByName: string;
  createdAt: string;
}

export interface DeductionEmployeeOption {
  id: string;
  employeeCode: string;
  fullName: string;
  position: string;
}

export async function listDeductionsData(params: {
  search?: string;
  type?: string;
  status?: string;
  employeeId?: string;
}): Promise<{
  rows: DeductionRow[];
  employees: DeductionEmployeeOption[];
  pendingTotal: number;
  appliedTotal: number;
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return {
      rows: [],
      employees: [],
      pendingTotal: 0,
      appliedTotal: 0,
      error: auth.error,
    };
  }

  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("deduction_entries")
    .select(
      "id, employee_id, deduction_type, title, description, amount, deduction_date, payroll_period_start, payroll_period_end, status, created_by, created_at"
    )
    .order("deduction_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (
    params.type &&
    params.type !== "all" &&
    ["late", "absence", "loan", "other"].includes(params.type)
  ) {
    query = query.eq("deduction_type", params.type as DeductionType);
  }

  if (
    params.status &&
    params.status !== "all" &&
    ["pending", "applied", "void"].includes(params.status)
  ) {
    query = query.eq("status", params.status as DeductionStatus);
  }

  if (params.employeeId && params.employeeId !== "all") {
    query = query.eq("employee_id", params.employeeId);
  }

  const [deductionsRes, employeesRes] = await Promise.all([
    query,
    supabase
      .from("employees")
      .select("id, employee_code, full_name, position")
      .order("employee_code", { ascending: true }),
  ]);

  if (deductionsRes.error) {
    return {
      rows: [],
      employees: [],
      pendingTotal: 0,
      appliedTotal: 0,
      error: `Gagal memuat data potongan: ${deductionsRes.error.message}`,
    };
  }

  const employees = (employeesRes.data ?? []).map((e) => ({
    id: e.id,
    employeeCode: e.employee_code,
    fullName: e.full_name,
    position: e.position,
  }));
  const empMap = new Map(employees.map((e) => [e.id, e]));

  const rawRows = deductionsRes.data ?? [];
  const creatorIds = Array.from(new Set(rawRows.map((r) => r.created_by)));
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

  const searchLower = params.search?.trim().toLowerCase() ?? "";

  let pendingTotal = 0;
  let appliedTotal = 0;

  const rows: DeductionRow[] = rawRows
    .map((r) => {
      const emp = empMap.get(r.employee_id);
      const amountNum = Number(r.amount);
      if (r.status === "pending") pendingTotal += amountNum;
      if (r.status === "applied") appliedTotal += amountNum;

      return {
        id: r.id,
        employeeId: r.employee_id,
        employeeCode: emp?.employeeCode ?? "-",
        employeeName: emp?.fullName ?? "Karyawan",
        deductionType: r.deduction_type,
        title: r.title,
        description: r.description,
        amount: amountNum,
        deductionDate: r.deduction_date,
        payrollPeriodStart: r.payroll_period_start,
        payrollPeriodEnd: r.payroll_period_end,
        status: r.status,
        createdByName: creatorMap.get(r.created_by) ?? "Pengelola",
        createdAt: r.created_at,
      };
    })
    .filter((row) => {
      if (!searchLower) return true;
      return (
        row.title.toLowerCase().includes(searchLower) ||
        row.description.toLowerCase().includes(searchLower) ||
        row.employeeName.toLowerCase().includes(searchLower) ||
        row.employeeCode.toLowerCase().includes(searchLower)
      );
    });

  return { rows, employees, pendingTotal, appliedTotal };
}

function revalidateDeductionRoutes(employeeId?: string) {
  revalidatePath("/super-admin/deductions");
  revalidatePath("/admin/deductions");
  if (employeeId) {
    revalidatePath(`/super-admin/employees/${employeeId}`);
    revalidatePath(`/admin/employees/${employeeId}`);
  }
}

export async function createDeductionAction(
  input: CreateDeductionInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = createDeductionSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data potongan tidak valid.";
    return { success: false, message: firstError };
  }

  const {
    employeeId,
    deductionType,
    title,
    description,
    amount,
    deductionDate,
    payrollPeriodStart,
    payrollPeriodEnd,
  } = parsed.data;

  const supabase = await createSupabaseServerClient();

  const { data: emp } = await supabase
    .from("employees")
    .select("id, employee_code, full_name")
    .eq("id", employeeId)
    .maybeSingle();

  if (!emp) {
    return { success: false, message: "Data karyawan tidak ditemukan." };
  }

  const { data: inserted, error } = await supabase
    .from("deduction_entries")
    .insert({
      employee_id: employeeId,
      deduction_type: deductionType,
      title,
      description,
      amount: amount.toFixed(2),
      deduction_date: deductionDate,
      payroll_period_start: payrollPeriodStart?.trim() || null,
      payroll_period_end: payrollPeriodEnd?.trim() || null,
      status: "pending",
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return {
      success: false,
      message: `Gagal mencatat potongan: ${error?.message ?? "Unknown error"}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "DEDUCTION_CREATED",
    entityType: "deduction_entries",
    entityId: inserted.id,
    newValues: {
      employee_id: employeeId,
      employee_code: emp.employee_code,
      deduction_type: deductionType,
      title,
      description,
      amount,
      deduction_date: deductionDate,
    },
    description: `Mencatat potongan (${deductionType}) "${title}" sebesar ${amount} untuk ${emp.employee_code} (${emp.full_name}).`,
  });

  revalidateDeductionRoutes(employeeId);
  return {
    success: true,
    message: `Potongan "${title}" untuk ${emp.full_name} berhasil dicatat.`,
  };
}

export async function updateDeductionAction(
  input: UpdateDeductionInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = updateDeductionSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data pembaruan potongan tidak valid.";
    return { success: false, message: firstError };
  }

  const {
    id,
    employeeId,
    deductionType,
    title,
    description,
    amount,
    deductionDate,
    payrollPeriodStart,
    payrollPeriodEnd,
  } = parsed.data;

  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("deduction_entries")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { success: false, message: "Catatan potongan tidak ditemukan." };
  }

  if (!canModifyDeduction(existing.status)) {
    return {
      success: false,
      message: `Potongan berstatus "${existing.status}" tidak dapat diubah secara langsung.`,
    };
  }

  const { error } = await supabase
    .from("deduction_entries")
    .update({
      employee_id: employeeId,
      deduction_type: deductionType,
      title,
      description,
      amount: amount.toFixed(2),
      deduction_date: deductionDate,
      payroll_period_start: payrollPeriodStart?.trim() || null,
      payroll_period_end: payrollPeriodEnd?.trim() || null,
    })
    .eq("id", id)
    .eq("status", "pending");

  if (error) {
    return {
      success: false,
      message: `Gagal memperbarui potongan: ${error.message}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "DEDUCTION_UPDATED",
    entityType: "deduction_entries",
    entityId: id,
    oldValues: {
      deduction_type: existing.deduction_type,
      title: existing.title,
      description: existing.description,
      amount: Number(existing.amount),
      deduction_date: existing.deduction_date,
    },
    newValues: {
      deduction_type: deductionType,
      title,
      description,
      amount,
      deduction_date: deductionDate,
    },
    description: `Mengoreksi potongan "${title}" (ID: ${id}).`,
  });

  revalidateDeductionRoutes(employeeId);
  return {
    success: true,
    message: `Potongan "${title}" berhasil diperbarui.`,
  };
}

export async function voidDeductionAction(
  input: VoidDeductionInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = voidDeductionSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Alasan pembatalan wajib diisi.";
    return { success: false, message: firstError };
  }

  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("deduction_entries")
    .select("id, employee_id, title, description, amount, status")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { success: false, message: "Catatan potongan tidak ditemukan." };
  }

  if (!canModifyDeduction(existing.status)) {
    return {
      success: false,
      message: `Potongan berstatus "${existing.status}" tidak dapat dibatalkan.`,
    };
  }

  const nextDescription = `${existing.description} [DIBATALKAN: ${parsed.data.voidReason}]`;

  const { error } = await supabase
    .from("deduction_entries")
    .update({
      status: "void",
      description: nextDescription,
    })
    .eq("id", existing.id)
    .eq("status", "pending");

  if (error) {
    return {
      success: false,
      message: `Gagal membatalkan potongan: ${error.message}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "DEDUCTION_VOIDED",
    entityType: "deduction_entries",
    entityId: existing.id,
    oldValues: { status: existing.status, description: existing.description },
    newValues: { status: "void", void_reason: parsed.data.voidReason },
    description: `Membatalkan (void) potongan "${existing.title}": ${parsed.data.voidReason}.`,
  });

  revalidateDeductionRoutes(existing.employee_id);
  return {
    success: true,
    message: `Potongan "${existing.title}" berhasil dibatalkan (void).`,
  };
}
