"use server";

import { revalidatePath } from "next/cache";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";
import {
  planSalarySettingTransition,
  type ExistingSalaryRange,
} from "@/lib/salary/effective-dates";
import {
  createBulkSalarySchema,
  createIndividualSalarySchema,
  type CreateBulkSalaryInput,
  type CreateIndividualSalaryInput,
} from "@/schemas/salary";
import type { ActionResult } from "@/features/auth/actions";
import type { EmploymentStatus } from "@/types";

export interface SalarySettingHistoryRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  baseSalary: number;
  dailyIncentive: number;
  latePenaltyPerMinute: number;
  effectiveFrom: string;
  effectiveUntil: string | null;
  notes: string | null;
  createdByName: string;
  createdAt: string;
}

export interface EmployeeSalaryOverviewRow {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  position: string;
  employmentStatus: EmploymentStatus;
  currentSetting: {
    id: string;
    baseSalary: number;
    dailyIncentive: number;
    latePenaltyPerMinute: number;
    effectiveFrom: string;
    effectiveUntil: string | null;
  } | null;
}

export async function getSalaryManagementData(): Promise<{
  overviews: EmployeeSalaryOverviewRow[];
  histories: SalarySettingHistoryRow[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin"]);
  if (!auth.ok) {
    return { overviews: [], histories: [], error: auth.error };
  }

  const supabase = await createSupabaseServerClient();

  const [employeesRes, settingsRes] = await Promise.all([
    supabase
      .from("employees")
      .select("id, employee_code, full_name, position, employment_status")
      .order("employee_code", { ascending: true }),
    supabase
      .from("salary_settings")
      .select(
        "id, employee_id, base_salary, daily_incentive, late_penalty_per_minute, effective_from, effective_until, notes, created_by, created_at"
      )
      .order("effective_from", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (employeesRes.error) {
    return {
      overviews: [],
      histories: [],
      error: `Gagal memuat data karyawan: ${employeesRes.error.message}`,
    };
  }

  if (settingsRes.error) {
    return {
      overviews: [],
      histories: [],
      error: `Gagal memuat pengaturan gaji: ${settingsRes.error.message}`,
    };
  }

  const employees = employeesRes.data ?? [];
  const settings = settingsRes.data ?? [];

  const empMap = new Map(employees.map((e) => [e.id, e]));
  const creatorIds = Array.from(new Set(settings.map((s) => s.created_by)));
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

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const overviews: EmployeeSalaryOverviewRow[] = employees.map((emp) => {
    const empSettings = settings.filter((s) => s.employee_id === emp.id);
    // Pilih pengaturan yang sedang aktif hari ini, atau terbaru bila jadwal akan datang
    const activeToday = empSettings.find(
      (s) =>
        s.effective_from <= today &&
        (s.effective_until === null || s.effective_until >= today)
    );
    const chosen = activeToday ?? empSettings[0] ?? null;

    return {
      employeeId: emp.id,
      employeeCode: emp.employee_code,
      fullName: emp.full_name,
      position: emp.position,
      employmentStatus: emp.employment_status,
      currentSetting: chosen
        ? {
            id: chosen.id,
            baseSalary: Number(chosen.base_salary),
            dailyIncentive: Number(chosen.daily_incentive),
            latePenaltyPerMinute: Number(chosen.late_penalty_per_minute),
            effectiveFrom: chosen.effective_from,
            effectiveUntil: chosen.effective_until,
          }
        : null,
    };
  });

  const histories: SalarySettingHistoryRow[] = settings.map((s) => {
    const emp = empMap.get(s.employee_id);
    return {
      id: s.id,
      employeeId: s.employee_id,
      employeeCode: emp?.employee_code ?? "-",
      employeeName: emp?.full_name ?? "Karyawan",
      baseSalary: Number(s.base_salary),
      dailyIncentive: Number(s.daily_incentive),
      latePenaltyPerMinute: Number(s.late_penalty_per_minute),
      effectiveFrom: s.effective_from,
      effectiveUntil: s.effective_until,
      notes: s.notes,
      createdByName: creatorMap.get(s.created_by) ?? "Super Admin",
      createdAt: s.created_at,
    };
  });

  return { overviews, histories };
}

export async function createIndividualSalarySettingAction(
  input: CreateIndividualSalaryInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = createIndividualSalarySchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Input pengaturan gaji tidak valid.";
    return { success: false, message: firstError };
  }

  const {
    employeeId,
    baseSalary,
    dailyIncentive,
    latePenaltyPerMinute,
    effectiveFrom,
    effectiveUntil,
    notes,
  } = parsed.data;

  const cleanUntil = effectiveUntil?.trim() || null;
  const cleanNotes = notes?.trim() || null;
  const supabase = await createSupabaseServerClient();

  const { data: employee } = await supabase
    .from("employees")
    .select("id, employee_code, full_name")
    .eq("id", employeeId)
    .maybeSingle();

  if (!employee) {
    return { success: false, message: "Karyawan tidak ditemukan." };
  }

  const { data: existingRows, error: fetchError } = await supabase
    .from("salary_settings")
    .select("id, effective_from, effective_until")
    .eq("employee_id", employeeId);

  if (fetchError) {
    return {
      success: false,
      message: `Gagal memeriksa histori gaji: ${fetchError.message}`,
    };
  }

  const existingRanges: ExistingSalaryRange[] = (existingRows ?? []).map(
    (r) => ({
      id: r.id,
      effectiveFrom: r.effective_from,
      effectiveUntil: r.effective_until,
    })
  );

  const plan = planSalarySettingTransition(
    existingRanges,
    effectiveFrom,
    cleanUntil
  );

  if (!plan.ok) {
    return { success: false, message: plan.reason };
  }

  if (plan.closePriorSettingId && plan.closePriorUntil) {
    const { error: closeErr } = await supabase
      .from("salary_settings")
      .update({ effective_until: plan.closePriorUntil })
      .eq("id", plan.closePriorSettingId);

    if (closeErr) {
      return {
        success: false,
        message: `Gagal menutup periode gaji sebelumnya: ${closeErr.message}`,
      };
    }
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("salary_settings")
    .insert({
      employee_id: employeeId,
      base_salary: baseSalary.toFixed(2),
      daily_incentive: dailyIncentive.toFixed(2),
      late_penalty_per_minute: latePenaltyPerMinute.toFixed(2),
      effective_from: effectiveFrom,
      effective_until: cleanUntil,
      notes: cleanNotes,
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (insertErr || !inserted) {
    return {
      success: false,
      message: `Gagal menyimpan pengaturan gaji: ${insertErr?.message ?? "Conflict tanggal efektif"}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "SALARY_SETTING_CREATED",
    entityType: "salary_settings",
    entityId: inserted.id,
    newValues: {
      employee_id: employeeId,
      employee_code: employee.employee_code,
      base_salary: baseSalary,
      daily_incentive: dailyIncentive,
      late_penalty_per_minute: latePenaltyPerMinute,
      effective_from: effectiveFrom,
      effective_until: cleanUntil,
      notes: cleanNotes,
    },
    description: `Mengatur gaji ${employee.employee_code} (${employee.full_name}) efektif ${effectiveFrom}.`,
  });

  revalidatePath("/super-admin/salary-settings");
  revalidatePath(`/super-admin/employees/${employeeId}`);
  revalidatePath(`/admin/employees/${employeeId}`);

  return {
    success: true,
    message: `Pengaturan gaji baru untuk ${employee.full_name} berhasil disimpan.`,
  };
}

export async function createBulkSalarySettingsAction(
  input: CreateBulkSalaryInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = createBulkSalarySchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Input pengaturan gaji massal tidak valid.";
    return { success: false, message: firstError };
  }

  const {
    employeeIds,
    baseSalary,
    dailyIncentive,
    latePenaltyPerMinute,
    effectiveFrom,
    effectiveUntil,
    notes,
  } = parsed.data;

  const cleanUntil = effectiveUntil?.trim() || null;
  const cleanNotes = notes?.trim() || null;
  const uniqueIds = Array.from(new Set(employeeIds));
  const supabase = await createSupabaseServerClient();

  const [employeesRes, existingSettingsRes] = await Promise.all([
    supabase
      .from("employees")
      .select("id, employee_code, full_name")
      .in("id", uniqueIds),
    supabase
      .from("salary_settings")
      .select("id, employee_id, effective_from, effective_until")
      .in("employee_id", uniqueIds),
  ]);

  const employees = employeesRes.data ?? [];
  if (employees.length === 0) {
    return { success: false, message: "Tidak ada karyawan valid yang dipilih." };
  }

  const empMap = new Map(employees.map((e) => [e.id, e]));
  const allSettings = existingSettingsRes.data ?? [];

  // Rencanakan & validasi semua karyawan terlebih dahulu agar tidak terjadi perubahan parsial
  const plans: {
    employeeId: string;
    closePriorSettingId: string | null;
    closePriorUntil: string | null;
  }[] = [];

  for (const empId of uniqueIds) {
    const emp = empMap.get(empId);
    if (!emp) continue;

    const existingRanges: ExistingSalaryRange[] = allSettings
      .filter((s) => s.employee_id === empId)
      .map((s) => ({
        id: s.id,
        effectiveFrom: s.effective_from,
        effectiveUntil: s.effective_until,
      }));

    const plan = planSalarySettingTransition(
      existingRanges,
      effectiveFrom,
      cleanUntil
    );

    if (!plan.ok) {
      return {
        success: false,
        message: `Konflik pada ${emp.employee_code} (${emp.full_name}): ${plan.reason}`,
      };
    }

    plans.push({
      employeeId: empId,
      closePriorSettingId: plan.closePriorSettingId,
      closePriorUntil: plan.closePriorUntil,
    });
  }

  for (const item of plans) {
    if (item.closePriorSettingId && item.closePriorUntil) {
      const { error: closeErr } = await supabase
        .from("salary_settings")
        .update({ effective_until: item.closePriorUntil })
        .eq("id", item.closePriorSettingId);

      if (closeErr) {
        return {
          success: false,
          message: `Gagal menutup histori gaji sebelumnya: ${closeErr.message}`,
        };
      }
    }
  }

  const insertPayload = plans.map((p) => ({
    employee_id: p.employeeId,
    base_salary: baseSalary.toFixed(2),
    daily_incentive: dailyIncentive.toFixed(2),
    late_penalty_per_minute: latePenaltyPerMinute.toFixed(2),
    effective_from: effectiveFrom,
    effective_until: cleanUntil,
    notes: cleanNotes,
    created_by: auth.user.id,
  }));

  const { error: bulkInsertErr } = await supabase
    .from("salary_settings")
    .insert(insertPayload);

  if (bulkInsertErr) {
    return {
      success: false,
      message: `Gagal menyimpan pengaturan massal: ${bulkInsertErr.message}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "SALARY_SETTINGS_BULK_CREATED",
    entityType: "salary_settings",
    newValues: {
      employee_count: plans.length,
      employee_ids: plans.map((p) => p.employeeId),
      base_salary: baseSalary,
      daily_incentive: dailyIncentive,
      late_penalty_per_minute: latePenaltyPerMinute,
      effective_from: effectiveFrom,
      effective_until: cleanUntil,
    },
    description: `Menerapkan pengaturan gaji massal untuk ${plans.length} karyawan efektif ${effectiveFrom}.`,
  });

  revalidatePath("/super-admin/salary-settings");
  revalidatePath("/super-admin/employees");
  return {
    success: true,
    message: `Pengaturan gaji massal berhasil diterapkan ke ${plans.length} karyawan.`,
  };
}
