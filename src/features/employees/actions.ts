"use server";

import { revalidatePath } from "next/cache";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";
import {
  createEmployeeSchema,
  linkEmployeeAccountSchema,
  toggleEmployeeStatusSchema,
  updateEmployeeSchema,
  type CreateEmployeeInput,
  type LinkEmployeeAccountInput,
  type ToggleEmployeeStatusInput,
  type UpdateEmployeeInput,
} from "@/schemas/employees";
import type { ActionResult } from "@/features/auth/actions";
import type { EmploymentStatus, UserRole } from "@/types";

export interface EmployeeListRow {
  id: string;
  employeeCode: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  position: string;
  joinDate: string;
  employmentStatus: EmploymentStatus;
  profileId: string | null;
  linkedAccount: {
    id: string;
    email: string;
    role: UserRole;
    isActive: boolean;
  } | null;
  createdAt: string;
}

export interface LinkableProfileOption {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  linkedEmployeeId: string | null;
}

export interface EmployeeDetailData {
  employee: EmployeeListRow;
  recentAttendances: {
    id: string;
    workDate: string;
    sessionName: string;
    status: string;
    checkInAt: string | null;
    checkOutAt: string | null;
    lateMinutes: number;
  }[];
  activeSalarySetting: {
    baseSalary: number;
    dailyIncentive: number;
    latePenaltyPerMinute: number;
    effectiveFrom: string;
  } | null;
  pendingDeductionsCount: number;
  pendingDeductionsTotal: number;
}

export async function listEmployeesForManagement(params: {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  rows: EmployeeListRow[];
  totalItems: number;
  page: number;
  totalPages: number;
  linkableProfiles: LinkableProfileOption[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return {
      rows: [],
      totalItems: 0,
      page: 1,
      totalPages: 1,
      linkableProfiles: [],
      error: auth.error,
    };
  }

  const supabase = await createSupabaseServerClient();
  const pageSize = Math.min(Math.max(params.pageSize ?? 10, 1), 50);
  const currentPage = Math.max(params.page ?? 1, 1);
  const offset = (currentPage - 1) * pageSize;

  let query = supabase
    .from("employees")
    .select(
      "id, profile_id, employee_code, full_name, phone, address, position, join_date, employment_status, created_at",
      { count: "exact" }
    )
    .order("employee_code", { ascending: true });

  if (
    params.status &&
    params.status !== "all" &&
    ["active", "inactive", "resigned"].includes(params.status)
  ) {
    query = query.eq("employment_status", params.status as EmploymentStatus);
  }

  const cleanSearch = params.search?.trim();
  if (cleanSearch) {
    const escaped = cleanSearch.replace(/[%_]/g, "\\$&");
    query = query.or(
      `employee_code.ilike.%${escaped}%,full_name.ilike.%${escaped}%,position.ilike.%${escaped}%,phone.ilike.%${escaped}%`
    );
  }

  const { data: empData, count, error } = await query.range(
    offset,
    offset + pageSize - 1
  );

  if (error) {
    return {
      rows: [],
      totalItems: 0,
      page: 1,
      totalPages: 1,
      linkableProfiles: [],
      error: `Gagal memuat daftar karyawan: ${error.message}`,
    };
  }

  // Ambil daftar profil untuk menampilkan status akun & dropdown account linking
  const [profilesRes, allLinkedEmployeesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, role, is_active")
      .order("full_name", { ascending: true }),
    supabase
      .from("employees")
      .select("id, profile_id")
      .not("profile_id", "is", null),
  ]);

  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p])
  );
  const employeeIdByProfile = new Map(
    (allLinkedEmployeesRes.data ?? []).map((e) => [
      e.profile_id as string,
      e.id,
    ])
  );

  const rows: EmployeeListRow[] = (empData ?? []).map((e) => {
    const linked = e.profile_id ? profileMap.get(e.profile_id) : undefined;
    return {
      id: e.id,
      employeeCode: e.employee_code,
      fullName: e.full_name,
      phone: e.phone,
      address: e.address,
      position: e.position,
      joinDate: e.join_date,
      employmentStatus: e.employment_status,
      profileId: e.profile_id,
      linkedAccount: linked
        ? {
            id: linked.id,
            email: linked.email,
            role: linked.role,
            isActive: linked.is_active,
          }
        : null,
      createdAt: e.created_at,
    };
  });

  // Admin hanya boleh menghubungkan akun non-super_admin
  const linkableProfiles: LinkableProfileOption[] = (profilesRes.data ?? [])
    .filter((p) => auth.user.role === "super_admin" || p.role !== "super_admin")
    .map((p) => ({
      id: p.id,
      fullName: p.full_name,
      email: p.email,
      role: p.role,
      linkedEmployeeId: employeeIdByProfile.get(p.id) ?? null,
    }));

  const totalItems = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  return {
    rows,
    totalItems,
    page: currentPage,
    totalPages,
    linkableProfiles,
  };
}

export async function getEmployeeDetailById(id: string): Promise<{
  data: EmployeeDetailData | null;
  linkableProfiles: LinkableProfileOption[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return { data: null, linkableProfiles: [], error: auth.error };
  }

  const supabase = await createSupabaseServerClient();

  const { data: emp, error: empError } = await supabase
    .from("employees")
    .select(
      "id, profile_id, employee_code, full_name, phone, address, position, join_date, employment_status, created_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (empError) {
    return {
      data: null,
      linkableProfiles: [],
      error: `Gagal memuat detail karyawan: ${empError.message}`,
    };
  }

  if (!emp) {
    return {
      data: null,
      linkableProfiles: [],
      error: "Data karyawan tidak ditemukan.",
    };
  }

  const [profilesRes, allLinkedRes, recordsRes, salaryRes, deductionsRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, role, is_active")
        .order("full_name", { ascending: true }),
      supabase
        .from("employees")
        .select("id, profile_id")
        .not("profile_id", "is", null),
      supabase
        .from("attendance_records")
        .select(
          "id, session_id, status, check_in_at, check_out_at, late_minutes"
        )
        .eq("employee_id", id)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("salary_settings")
        .select(
          "base_salary, daily_incentive, late_penalty_per_minute, effective_from"
        )
        .eq("employee_id", id)
        .order("effective_from", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("deduction_entries")
        .select("amount")
        .eq("employee_id", id)
        .eq("status", "pending"),
    ]);

  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p])
  );
  const employeeIdByProfile = new Map(
    (allLinkedRes.data ?? []).map((e) => [e.profile_id as string, e.id])
  );
  const linked = emp.profile_id ? profileMap.get(emp.profile_id) : undefined;

  const sessionIds = Array.from(
    new Set((recordsRes.data ?? []).map((r) => r.session_id))
  );
  const sessionMap = new Map<
    string,
    { workDate: string; sessionName: string }
  >();
  if (sessionIds.length > 0) {
    const { data: sessions } = await supabase
      .from("attendance_sessions")
      .select("id, work_date, session_name")
      .in("id", sessionIds);
    for (const s of sessions ?? []) {
      sessionMap.set(s.id, {
        workDate: s.work_date,
        sessionName: s.session_name,
      });
    }
  }

  const pendingRows = deductionsRes.data ?? [];
  const pendingDeductionsTotal = pendingRows.reduce(
    (acc, row) => acc + Number(row.amount),
    0
  );

  const linkableProfiles: LinkableProfileOption[] = (profilesRes.data ?? [])
    .filter((p) => auth.user.role === "super_admin" || p.role !== "super_admin")
    .map((p) => ({
      id: p.id,
      fullName: p.full_name,
      email: p.email,
      role: p.role,
      linkedEmployeeId: employeeIdByProfile.get(p.id) ?? null,
    }));

  return {
    data: {
      employee: {
        id: emp.id,
        employeeCode: emp.employee_code,
        fullName: emp.full_name,
        phone: emp.phone,
        address: emp.address,
        position: emp.position,
        joinDate: emp.join_date,
        employmentStatus: emp.employment_status,
        profileId: emp.profile_id,
        linkedAccount: linked
          ? {
              id: linked.id,
              email: linked.email,
              role: linked.role,
              isActive: linked.is_active,
            }
          : null,
        createdAt: emp.created_at,
      },
      recentAttendances: (recordsRes.data ?? []).map((rec) => {
        const ses = sessionMap.get(rec.session_id);
        return {
          id: rec.id,
          workDate: ses?.workDate ?? "-",
          sessionName: ses?.sessionName ?? "Sesi Kerja",
          status: rec.status,
          checkInAt: rec.check_in_at,
          checkOutAt: rec.check_out_at,
          lateMinutes: rec.late_minutes,
        };
      }),
      activeSalarySetting: salaryRes.data
        ? {
            baseSalary: Number(salaryRes.data.base_salary),
            dailyIncentive: Number(salaryRes.data.daily_incentive),
            latePenaltyPerMinute: Number(salaryRes.data.late_penalty_per_minute),
            effectiveFrom: salaryRes.data.effective_from,
          }
        : null,
      pendingDeductionsCount: pendingRows.length,
      pendingDeductionsTotal,
    },
    linkableProfiles,
  };
}

function revalidateEmployeeViews(employeeId?: string) {
  revalidatePath("/super-admin");
  revalidatePath("/super-admin/employees");
  revalidatePath("/admin");
  revalidatePath("/admin/employees");
  if (employeeId) {
    revalidatePath(`/super-admin/employees/${employeeId}`);
    revalidatePath(`/admin/employees/${employeeId}`);
  }
}

export async function createEmployeeAction(
  input: CreateEmployeeInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = createEmployeeSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data karyawan tidak valid.";
    return { success: false, message: firstError };
  }

  const {
    employeeCode,
    fullName,
    phone,
    address,
    position,
    joinDate,
    employmentStatus,
    profileId,
  } = parsed.data;

  const targetProfileId = profileId?.trim() || null;
  const normalizedCode = employeeCode.toUpperCase();

  const supabase = await createSupabaseServerClient();

  if (targetProfileId) {
    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", targetProfileId)
      .maybeSingle();

    if (!targetProfile) {
      return { success: false, message: "Akun pengguna yang dipilih tidak ditemukan." };
    }
    if (auth.user.role === "admin" && targetProfile.role === "super_admin") {
      return {
        success: false,
        message: "Admin tidak diizinkan menghubungkan akun Super Admin.",
      };
    }

    const { data: alreadyLinked } = await supabase
      .from("employees")
      .select("id, employee_code")
      .eq("profile_id", targetProfileId)
      .maybeSingle();

    if (alreadyLinked) {
      return {
        success: false,
        message: `Akun tersebut sudah terhubung dengan karyawan ${alreadyLinked.employee_code}.`,
      };
    }
  }

  const { data: inserted, error } = await supabase
    .from("employees")
    .insert({
      employee_code: normalizedCode,
      full_name: fullName,
      phone: phone?.trim() || null,
      address: address?.trim() || null,
      position,
      join_date: joinDate,
      employment_status: employmentStatus,
      profile_id: targetProfileId,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    if (error?.code === "23505") {
      return {
        success: false,
        message: `Kode karyawan ${normalizedCode} sudah digunakan.`,
      };
    }
    return {
      success: false,
      message: `Gagal menambah karyawan: ${error?.message ?? "Unknown error"}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "EMPLOYEE_CREATED",
    entityType: "employees",
    entityId: inserted.id,
    newValues: {
      employee_code: normalizedCode,
      full_name: fullName,
      position,
      employment_status: employmentStatus,
      profile_id: targetProfileId,
    },
    description: `Menambahkan karyawan baru ${normalizedCode} — ${fullName}.`,
  });

  revalidateEmployeeViews(inserted.id);
  return {
    success: true,
    message: `Karyawan ${normalizedCode} (${fullName}) berhasil ditambahkan.`,
    data: { id: inserted.id },
  };
}

export async function updateEmployeeAction(
  input: UpdateEmployeeInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = updateEmployeeSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data pembaruan karyawan tidak valid.";
    return { success: false, message: firstError };
  }

  const {
    id,
    employeeCode,
    fullName,
    phone,
    address,
    position,
    joinDate,
    employmentStatus,
    profileId,
  } = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: fetchError } = await supabase
    .from("employees")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { success: false, message: "Data karyawan tidak ditemukan." };
  }

  const targetProfileId = profileId?.trim() || null;
  const normalizedCode = employeeCode.toUpperCase();

  // Admin tidak boleh mengubah keterhubungan akun milik Super Admin
  if (
    auth.user.role === "admin" &&
    existing.profile_id &&
    existing.profile_id !== targetProfileId
  ) {
    const { data: oldProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", existing.profile_id)
      .maybeSingle();

    if (oldProfile?.role === "super_admin") {
      return {
        success: false,
        message: "Admin tidak diizinkan mengubah tautan akun Super Admin.",
      };
    }
  }

  if (targetProfileId && targetProfileId !== existing.profile_id) {
    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", targetProfileId)
      .maybeSingle();

    if (!targetProfile) {
      return { success: false, message: "Akun pengguna tidak ditemukan." };
    }
    if (auth.user.role === "admin" && targetProfile.role === "super_admin") {
      return {
        success: false,
        message: "Admin tidak diizinkan menghubungkan akun Super Admin.",
      };
    }

    const { data: alreadyLinked } = await supabase
      .from("employees")
      .select("id, employee_code")
      .eq("profile_id", targetProfileId)
      .neq("id", id)
      .maybeSingle();

    if (alreadyLinked) {
      return {
        success: false,
        message: `Akun sudah terhubung ke karyawan ${alreadyLinked.employee_code}.`,
      };
    }
  }

  const { error } = await supabase
    .from("employees")
    .update({
      employee_code: normalizedCode,
      full_name: fullName,
      phone: phone?.trim() || null,
      address: address?.trim() || null,
      position,
      join_date: joinDate,
      employment_status: employmentStatus,
      profile_id: targetProfileId,
    })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        message: `Kode karyawan ${normalizedCode} sudah digunakan karyawan lain.`,
      };
    }
    return {
      success: false,
      message: `Gagal memperbarui data karyawan: ${error.message}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "EMPLOYEE_UPDATED",
    entityType: "employees",
    entityId: id,
    oldValues: {
      employee_code: existing.employee_code,
      full_name: existing.full_name,
      position: existing.position,
      employment_status: existing.employment_status,
      profile_id: existing.profile_id,
    },
    newValues: {
      employee_code: normalizedCode,
      full_name: fullName,
      position,
      employment_status: employmentStatus,
      profile_id: targetProfileId,
    },
    description: `Memperbarui data karyawan ${normalizedCode} — ${fullName}.`,
  });

  revalidateEmployeeViews(id);
  return {
    success: true,
    message: `Data karyawan ${normalizedCode} berhasil diperbarui.`,
  };
}

export async function toggleEmployeeStatusAction(
  input: ToggleEmployeeStatusInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = toggleEmployeeStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "Status karyawan tidak valid." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: fetchError } = await supabase
    .from("employees")
    .select("id, employee_code, full_name, employment_status")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { success: false, message: "Data karyawan tidak ditemukan." };
  }

  const { error } = await supabase
    .from("employees")
    .update({ employment_status: parsed.data.employmentStatus })
    .eq("id", parsed.data.id);

  if (error) {
    return {
      success: false,
      message: `Gagal mengubah status karyawan: ${error.message}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "EMPLOYEE_STATUS_CHANGED",
    entityType: "employees",
    entityId: existing.id,
    oldValues: { employment_status: existing.employment_status },
    newValues: {
      employment_status: parsed.data.employmentStatus,
      reason: parsed.data.reason ?? null,
    },
    description: `Mengubah status karyawan ${existing.employee_code} (${existing.full_name}) dari ${existing.employment_status} menjadi ${parsed.data.employmentStatus}.`,
  });

  revalidateEmployeeViews(existing.id);
  return {
    success: true,
    message: `Status ${existing.full_name} berhasil diubah menjadi ${parsed.data.employmentStatus}.`,
  };
}

export async function linkEmployeeAccountAction(
  input: LinkEmployeeAccountInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) return { success: false, message: auth.error };

  const parsed = linkEmployeeAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "Data penautan akun tidak valid." };
  }

  const { employeeId, profileId } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("employees")
    .select("id, employee_code, full_name, profile_id")
    .eq("id", employeeId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { success: false, message: "Data karyawan tidak ditemukan." };
  }

  if (profileId) {
    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("id, role, email")
      .eq("id", profileId)
      .maybeSingle();

    if (!targetProfile) {
      return { success: false, message: "Akun pengguna tidak ditemukan." };
    }
    if (auth.user.role === "admin" && targetProfile.role === "super_admin") {
      return {
        success: false,
        message: "Admin tidak diizinkan menghubungkan akun Super Admin.",
      };
    }

    const { data: conflict } = await supabase
      .from("employees")
      .select("id, employee_code")
      .eq("profile_id", profileId)
      .neq("id", employeeId)
      .maybeSingle();

    if (conflict) {
      return {
        success: false,
        message: `Akun ${targetProfile.email} sudah terhubung dengan karyawan ${conflict.employee_code}.`,
      };
    }
  } else if (existing.profile_id && auth.user.role === "admin") {
    const { data: oldProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", existing.profile_id)
      .maybeSingle();

    if (oldProfile?.role === "super_admin") {
      return {
        success: false,
        message: "Admin tidak diizinkan melepas tautan akun Super Admin.",
      };
    }
  }

  const { error } = await supabase
    .from("employees")
    .update({ profile_id: profileId })
    .eq("id", employeeId);

  if (error) {
    return {
      success: false,
      message: `Gagal memperbarui tautan akun: ${error.message}`,
    };
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: profileId ? "EMPLOYEE_ACCOUNT_LINKED" : "EMPLOYEE_ACCOUNT_UNLINKED",
    entityType: "employees",
    entityId: employeeId,
    oldValues: { profile_id: existing.profile_id },
    newValues: { profile_id: profileId },
    description: profileId
      ? `Menghubungkan karyawan ${existing.employee_code} ke akun pengguna.`
      : `Melepaskan tautan akun dari karyawan ${existing.employee_code}.`,
  });

  revalidateEmployeeViews(employeeId);
  return {
    success: true,
    message: profileId
      ? "Akun pengguna berhasil dihubungkan ke karyawan."
      : "Tautan akun berhasil dilepaskan.",
  };
}
