import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { EmploymentStatus, UserRole } from "@/types";

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    position: string;
    employmentStatus: EmploymentStatus;
  } | null;
}

export type AuthLookupStatus =
  | { status: "authenticated"; user: AuthenticatedUser }
  | { status: "unauthenticated" }
  | { status: "inactive" }
  | { status: "missing_profile" }
  | { status: "misconfigured"; message: string };

/**
 * Mengambil identitas pengguna terautentikasi langsung dari Supabase Auth + tabel profiles.
 * Sumber kebenaran role selalu berasal dari database server-side.
 */
export async function getAuthSession(): Promise<AuthLookupStatus> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return {
      status: "misconfigured",
      message:
        "Konfigurasi Supabase (.env.local) belum diatur. Lengkapi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY terlebih dahulu.",
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { status: "unauthenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return { status: "missing_profile" };
    }

    if (!profile.is_active) {
      return { status: "inactive" };
    }

    const { data: employee } = await supabase
      .from("employees")
      .select("id, employee_code, full_name, position, employment_status")
      .eq("profile_id", user.id)
      .maybeSingle();

    return {
      status: "authenticated",
      user: {
        id: profile.id,
        email: profile.email || user.email || "",
        fullName: profile.full_name,
        phone: profile.phone,
        role: profile.role,
        isActive: profile.is_active,
        employee: employee
          ? {
              id: employee.id,
              employeeCode: employee.employee_code,
              fullName: employee.full_name,
              position: employee.position,
              employmentStatus: employee.employment_status,
            }
          : null,
      },
    };
  } catch (error) {
    return {
      status: "misconfigured",
      message:
        error instanceof Error
          ? error.message
          : "Gagal memverifikasi sesi autentikasi.",
    };
  }
}
