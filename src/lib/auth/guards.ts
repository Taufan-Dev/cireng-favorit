import { redirect } from "next/navigation";
import { ROLE_HOME_PATHS } from "@/lib/constants/navigation";
import type { UserRole } from "@/types";
import { getAuthSession, type AuthenticatedUser } from "./session";

/**
 * Memastikan request berasal dari pengguna aktif yang terautentikasi.
 * Mengarahkan ke /login jika belum login, sesi kedaluwarsa, atau akun dinonaktifkan.
 */
export async function requireAuth(): Promise<AuthenticatedUser> {
  const session = await getAuthSession();

  if (session.status === "misconfigured") {
    redirect("/login?reason=config_error");
  }

  if (session.status === "inactive") {
    redirect("/login?reason=inactive");
  }

  if (session.status === "missing_profile") {
    redirect("/login?reason=missing_profile");
  }

  if (session.status !== "authenticated") {
    redirect("/login?reason=session_expired");
  }

  return session.user;
}

/**
 * Memastikan pengguna memiliki salah satu role yang diizinkan di server.
 * Jika role tidak sesuai, pengguna diarahkan ke dashboard miliknya atau /unauthorized.
 */
export async function requireRole(
  allowedRoles: UserRole[]
): Promise<AuthenticatedUser> {
  const user = await requireAuth();

  if (!allowedRoles.includes(user.role)) {
    redirect(ROLE_HOME_PATHS[user.role] ?? "/unauthorized");
  }

  return user;
}

/**
 * Guard khusus Server Actions / Route Handlers agar mengembalikan error terstruktur
 * tanpa melakukan redirect HTML.
 */
export async function authorizeApiRole(
  allowedRoles: UserRole[]
): Promise<
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; status: 401 | 403 | 500; error: string }
> {
  const session = await getAuthSession();

  if (session.status === "misconfigured") {
    return { ok: false, status: 500, error: session.message };
  }

  if (session.status === "inactive") {
    return {
      ok: false,
      status: 403,
      error: "Akun Anda berstatus nonaktif. Hubungi Super Admin.",
    };
  }

  if (session.status !== "authenticated") {
    return {
      ok: false,
      status: 401,
      error: "Sesi Anda telah berakhir. Silakan login kembali.",
    };
  }

  if (!allowedRoles.includes(session.user.role)) {
    return {
      ok: false,
      status: 403,
      error: "Anda tidak memiliki kewenangan untuk mengakses fitur ini.",
    };
  }

  return { ok: true, user: session.user };
}
