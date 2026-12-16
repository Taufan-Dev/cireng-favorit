"use server";

import { revalidatePath } from "next/cache";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
  type UpdateUserInput,
} from "@/schemas/users";
import type { ActionResult } from "@/features/auth/actions";
import type { UserRole } from "@/types";

export interface ManagedUserRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
  } | null;
}

export interface LinkableEmployeeOption {
  id: string;
  employeeCode: string;
  fullName: string;
  profileId: string | null;
}

export async function listManagedUsers(): Promise<{
  users: ManagedUserRow[];
  employees: LinkableEmployeeOption[];
  error?: string;
}> {
  const auth = await authorizeApiRole(["super_admin"]);
  if (!auth.ok) {
    return { users: [], employees: [], error: auth.error };
  }

  const supabase = await createSupabaseServerClient();

  const [profilesRes, employeesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, role, is_active, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("employees")
      .select("id, employee_code, full_name, profile_id")
      .order("employee_code", { ascending: true }),
  ]);

  if (profilesRes.error) {
    return {
      users: [],
      employees: [],
      error: `Gagal memuat daftar akun: ${profilesRes.error.message}`,
    };
  }

  const employeesList = employeesRes.data ?? [];
  const employeeByProfile = new Map(
    employeesList
      .filter((e) => e.profile_id !== null)
      .map((e) => [
        e.profile_id as string,
        {
          id: e.id,
          employeeCode: e.employee_code,
          fullName: e.full_name,
        },
      ])
  );

  const users: ManagedUserRow[] = (profilesRes.data ?? []).map((p) => ({
    id: p.id,
    fullName: p.full_name,
    email: p.email,
    phone: p.phone,
    role: p.role,
    isActive: p.is_active,
    createdAt: p.created_at,
    employee: employeeByProfile.get(p.id) ?? null,
  }));

  const employees: LinkableEmployeeOption[] = employeesList.map((e) => ({
    id: e.id,
    employeeCode: e.employee_code,
    fullName: e.full_name,
    profileId: e.profile_id,
  }));

  return { users, employees };
}

export async function createUserAccountAction(
  input: CreateUserInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin"]);
  if (!auth.ok) {
    return { success: false, message: auth.error };
  }

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data akun tidak valid.";
    return { success: false, message: firstError };
  }

  const { fullName, email, phone, password, role, employeeId } = parsed.data;
  const normalizedPhone = phone?.trim() || null;
  const targetEmployeeId = employeeId?.trim() || null;

  try {
    const adminClient = createSupabaseAdminClient();

    // Validasi bahwa karyawan target belum terhubung dengan akun lain
    if (targetEmployeeId) {
      const { data: targetEmployee, error: empCheckError } = await adminClient
        .from("employees")
        .select("id, profile_id, employee_code")
        .eq("id", targetEmployeeId)
        .maybeSingle();

      if (empCheckError || !targetEmployee) {
        return { success: false, message: "Data karyawan tidak ditemukan." };
      }
      if (targetEmployee.profile_id) {
        return {
          success: false,
          message: `Karyawan ${targetEmployee.employee_code} sudah terhubung dengan akun lain.`,
        };
      }
    }

    const { data: createdAuth, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
        app_metadata: { role },
      });

    if (createError || !createdAuth.user) {
      return {
        success: false,
        message: `Gagal membuat akun: ${createError?.message ?? "Unknown error"}`,
      };
    }

    const newUserId = createdAuth.user.id;

    // Pastikan profil ter-update lengkap (phone, role, full_name)
    const { error: profileUpsertError } = await adminClient
      .from("profiles")
      .upsert(
        {
          id: newUserId,
          full_name: fullName,
          email,
          phone: normalizedPhone,
          role,
          is_active: true,
        },
        { onConflict: "id" }
      );

    if (profileUpsertError) {
      return {
        success: false,
        message: `Akun dibuat tetapi gagal menyimpan profil: ${profileUpsertError.message}`,
      };
    }

    if (targetEmployeeId) {
      const { error: linkError } = await adminClient
        .from("employees")
        .update({ profile_id: newUserId })
        .eq("id", targetEmployeeId)
        .is("profile_id", null);

      if (linkError) {
        return {
          success: false,
          message: `Akun dibuat tetapi gagal menghubungkan ke karyawan: ${linkError.message}`,
        };
      }
    }

    await recordAuditLog({
      userId: auth.user.id,
      action: "USER_CREATED",
      entityType: "profiles",
      entityId: newUserId,
      newValues: {
        full_name: fullName,
        email,
        role,
        employee_id: targetEmployeeId,
      },
      description: `Membuat akun baru ${email} dengan role ${role}.`,
    });

    revalidatePath("/super-admin/users");
    return { success: true, message: `Akun ${email} berhasil dibuat.` };
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : "Gagal membuat akun pengguna baru.",
    };
  }
}

export async function updateUserAccountAction(
  input: UpdateUserInput
): Promise<ActionResult> {
  const auth = await authorizeApiRole(["super_admin"]);
  if (!auth.ok) {
    return { success: false, message: auth.error };
  }

  const parsed = updateUserSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data pembaruan akun tidak valid.";
    return { success: false, message: firstError };
  }

  const { userId, fullName, phone, role, isActive, employeeId } = parsed.data;
  const normalizedPhone = phone?.trim() || null;
  const targetEmployeeId = employeeId?.trim() || null;

  // Cegah Super Admin menonaktifkan dirinya sendiri atau menurunkan role dirinya sendiri
  if (userId === auth.user.id) {
    if (!isActive) {
      return {
        success: false,
        message: "Anda tidak dapat menonaktifkan akun Super Admin Anda sendiri.",
      };
    }
    if (role !== "super_admin") {
      return {
        success: false,
        message: "Anda tidak dapat menurunkan role akun Anda sendiri.",
      };
    }
  }

  try {
    const adminClient = createSupabaseAdminClient();

    const { data: existingProfile, error: fetchError } = await adminClient
      .from("profiles")
      .select("id, full_name, email, phone, role, is_active")
      .eq("id", userId)
      .maybeSingle();

    if (fetchError || !existingProfile) {
      return { success: false, message: "Akun pengguna tidak ditemukan." };
    }

    // Pastikan minimal masih ada 1 Super Admin aktif
    if (
      existingProfile.role === "super_admin" &&
      (role !== "super_admin" || !isActive)
    ) {
      const { count } = await adminClient
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "super_admin")
        .eq("is_active", true);

      if ((count ?? 0) <= 1) {
        return {
          success: false,
          message:
            "Sistem wajib memiliki minimal satu akun Super Admin yang aktif.",
        };
      }
    }

    if (targetEmployeeId) {
      const { data: empCheck } = await adminClient
        .from("employees")
        .select("id, profile_id, employee_code")
        .eq("id", targetEmployeeId)
        .maybeSingle();

      if (!empCheck) {
        return { success: false, message: "Karyawan yang dipilih tidak ditemukan." };
      }

      if (empCheck.profile_id && empCheck.profile_id !== userId) {
        return {
          success: false,
          message: `Karyawan ${empCheck.employee_code} sudah terhubung dengan akun lain.`,
        };
      }
    }

    const { error: updateProfileError } = await adminClient
      .from("profiles")
      .update({
        full_name: fullName,
        phone: normalizedPhone,
        role,
        is_active: isActive,
      })
      .eq("id", userId);

    if (updateProfileError) {
      return {
        success: false,
        message: `Gagal memperbarui akun: ${updateProfileError.message}`,
      };
    }

    // Sinkronkan app_metadata role ke Supabase Auth
    await adminClient.auth.admin.updateUserById(userId, {
      app_metadata: { role },
      user_metadata: { full_name: fullName },
    });

    // Lepaskan relasi karyawan lama jika berubah, lalu hubungkan yang baru
    await adminClient
      .from("employees")
      .update({ profile_id: null })
      .eq("profile_id", userId);

    if (targetEmployeeId) {
      await adminClient
        .from("employees")
        .update({ profile_id: userId })
        .eq("id", targetEmployeeId);
    }

    await recordAuditLog({
      userId: auth.user.id,
      action: "USER_UPDATED",
      entityType: "profiles",
      entityId: userId,
      oldValues: {
        full_name: existingProfile.full_name,
        phone: existingProfile.phone,
        role: existingProfile.role,
        is_active: existingProfile.is_active,
      },
      newValues: {
        full_name: fullName,
        phone: normalizedPhone,
        role,
        is_active: isActive,
        employee_id: targetEmployeeId,
      },
      description: `Memperbarui akun ${existingProfile.email} (role: ${role}, aktif: ${isActive}).`,
    });

    revalidatePath("/super-admin/users");
    return {
      success: true,
      message: `Akun ${existingProfile.email} berhasil diperbarui.`,
    };
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : "Gagal memperbarui data akun.",
    };
  }
}
