"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthSession } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/security/audit";
import { ROLE_HOME_PATHS } from "@/lib/constants/navigation";
import {
  changePasswordSchema,
  loginSchema,
  updateProfileSchema,
  type ChangePasswordValues,
  type LoginFormValues,
  type UpdateProfileValues,
} from "@/schemas/auth";

export interface ActionResult<T = undefined> {
  success: boolean;
  message: string;
  data?: T;
}

export async function loginAction(
  values: LoginFormValues
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Input login tidak valid.";
    return { success: false, message: firstError };
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return {
      success: false,
      message:
        "Konfigurasi Supabase (.env.local) belum diatur. Hubungi pengelola sistem.",
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error || !data.user) {
      return {
        success: false,
        message: "Email atau password salah. Periksa kembali kredensial Anda.",
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, role, is_active, full_name")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profileError || !profile) {
      await supabase.auth.signOut();
      return {
        success: false,
        message:
          "Profil pengguna belum terdaftar pada sistem. Hubungi Super Admin.",
      };
    }

    if (!profile.is_active) {
      await supabase.auth.signOut();
      return {
        success: false,
        message:
          "Akun Anda berstatus nonaktif. Hubungi Super Admin untuk mengaktifkan akun.",
      };
    }

    if (profile.role === "super_admin" || profile.role === "admin") {
      await recordAuditLog({
        userId: profile.id,
        action: "USER_LOGIN",
        entityType: "profiles",
        entityId: profile.id,
        description: `${profile.full_name} (${profile.role}) berhasil login.`,
      });
    }

    const redirectTo = ROLE_HOME_PATHS[profile.role] ?? "/employee";
    return {
      success: true,
      message: "Login berhasil. Mengarahkan ke dashboard...",
      data: { redirectTo },
    };
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses login.",
    };
  }
}

export async function logoutAction(): Promise<void> {
  try {
    const session = await getAuthSession();
    const supabase = await createSupabaseServerClient();

    if (
      session.status === "authenticated" &&
      (session.user.role === "super_admin" || session.user.role === "admin")
    ) {
      await recordAuditLog({
        userId: session.user.id,
        action: "USER_LOGOUT",
        entityType: "profiles",
        entityId: session.user.id,
        description: `${session.user.fullName} keluar dari sistem.`,
      });
    }

    await supabase.auth.signOut();
  } catch (err) {
    console.error("[Logout] Error:", err);
  }

  redirect("/login?reason=logged_out");
}

export async function updateOwnProfileAction(
  values: UpdateProfileValues
): Promise<ActionResult> {
  const session = await getAuthSession();
  if (session.status !== "authenticated") {
    return {
      success: false,
      message: "Sesi Anda telah berakhir. Silakan login kembali.",
    };
  }

  const parsed = updateProfileSchema.safeParse(values);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data profil tidak valid.";
    return { success: false, message: firstError };
  }

  const supabase = await createSupabaseServerClient();
  const normalizedPhone = parsed.data.phone?.trim() || null;

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: normalizedPhone,
    })
    .eq("id", session.user.id);

  if (error) {
    return {
      success: false,
      message: `Gagal memperbarui profil: ${error.message}`,
    };
  }

  if (session.user.role === "super_admin" || session.user.role === "admin") {
    await recordAuditLog({
      userId: session.user.id,
      action: "PROFILE_UPDATED",
      entityType: "profiles",
      entityId: session.user.id,
      oldValues: {
        full_name: session.user.fullName,
        phone: session.user.phone,
      },
      newValues: {
        full_name: parsed.data.fullName,
        phone: normalizedPhone,
      },
      description: `Memperbarui profil pribadi (${parsed.data.fullName}).`,
    });
  }

  revalidatePath("/", "layout");
  return { success: true, message: "Profil pribadi berhasil diperbarui." };
}

export async function changeOwnPasswordAction(
  values: ChangePasswordValues
): Promise<ActionResult> {
  const session = await getAuthSession();
  if (session.status !== "authenticated") {
    return {
      success: false,
      message: "Sesi Anda telah berakhir. Silakan login kembali.",
    };
  }

  const parsed = changePasswordSchema.safeParse(values);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Data password tidak valid.";
    return { success: false, message: firstError };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (error) {
    return {
      success: false,
      message: `Gagal mengubah password: ${error.message}`,
    };
  }

  if (session.user.role === "super_admin" || session.user.role === "admin") {
    await recordAuditLog({
      userId: session.user.id,
      action: "PASSWORD_CHANGED",
      entityType: "profiles",
      entityId: session.user.id,
      description: `${session.user.fullName} mengubah password akunnya.`,
    });
  }

  return { success: true, message: "Password berhasil diperbarui." };
}
