import type { NavItem, UserRole } from "@/types";

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin Operasional",
  employee: "Karyawan",
};

export const ROLE_HOME_PATHS: Record<UserRole, string> = {
  super_admin: "/super-admin",
  admin: "/admin",
  employee: "/employee",
};

export const NAVIGATION_ITEMS: NavItem[] = [
  // Super Admin
  {
    label: "Dashboard",
    href: "/super-admin",
    iconName: "layout-dashboard",
    roles: ["super_admin"],
    section: "Utama",
  },
  {
    label: "Manajemen Akun",
    href: "/super-admin/users",
    iconName: "user-check",
    roles: ["super_admin"],
    section: "Master Data",
  },
  {
    label: "Karyawan",
    href: "/super-admin/employees",
    iconName: "users",
    roles: ["super_admin"],
    section: "Master Data",
  },
  {
    label: "Pengaturan Gaji",
    href: "/super-admin/salary-settings",
    iconName: "wallet",
    roles: ["super_admin"],
    section: "Kompensasi",
  },
  {
    label: "Potongan Gaji",
    href: "/super-admin/deductions",
    iconName: "minus-circle",
    roles: ["super_admin"],
    section: "Kompensasi",
  },
  {
    label: "Sesi Absensi",
    href: "/super-admin/attendance-sessions",
    iconName: "calendar-clock",
    roles: ["super_admin"],
    section: "Absensi",
  },
  {
    label: "Tampilan QR",
    href: "/super-admin/qr-display",
    iconName: "qr-code",
    roles: ["super_admin"],
    section: "Absensi",
  },
  {
    label: "Rekap Absensi",
    href: "/super-admin/attendance-recap",
    iconName: "clipboard-list",
    roles: ["super_admin"],
    section: "Absensi",
  },
  {
    label: "Koreksi Absensi",
    href: "/super-admin/attendance-adjustments",
    iconName: "file-edit",
    roles: ["super_admin"],
    section: "Absensi",
  },
  {
    label: "Payroll",
    href: "/super-admin/payroll",
    iconName: "banknote",
    roles: ["super_admin"],
    section: "Penggajian & Laporan",
  },
  {
    label: "Laporan PDF",
    href: "/super-admin/reports",
    iconName: "file-text",
    roles: ["super_admin"],
    section: "Penggajian & Laporan",
  },
  {
    label: "Audit Log",
    href: "/super-admin/audit-logs",
    iconName: "shield-alert",
    roles: ["super_admin"],
    section: "Penggajian & Laporan",
  },
  {
    label: "Absensi Saya",
    href: "/super-admin/my-attendance",
    iconName: "clock",
    roles: ["super_admin"],
    section: "Pribadi",
  },
  {
    label: "Slip Gaji Saya",
    href: "/super-admin/my-payslips",
    iconName: "receipt",
    roles: ["super_admin"],
    section: "Pribadi",
  },
  {
    label: "Pengaturan",
    href: "/super-admin/settings",
    iconName: "settings",
    roles: ["super_admin"],
    section: "Pribadi",
  },

  // Admin
  {
    label: "Dashboard",
    href: "/admin",
    iconName: "layout-dashboard",
    roles: ["admin"],
    section: "Utama",
  },
  {
    label: "Karyawan",
    href: "/admin/employees",
    iconName: "users",
    roles: ["admin"],
    section: "Operasional",
  },
  {
    label: "Sesi Absensi",
    href: "/admin/attendance-sessions",
    iconName: "calendar-clock",
    roles: ["admin"],
    section: "Absensi",
  },
  {
    label: "Tampilan QR",
    href: "/admin/qr-display",
    iconName: "qr-code",
    roles: ["admin"],
    section: "Absensi",
  },
  {
    label: "Rekap Absensi",
    href: "/admin/attendance-recap",
    iconName: "clipboard-list",
    roles: ["admin"],
    section: "Absensi",
  },
  {
    label: "Koreksi Absensi",
    href: "/admin/attendance-adjustments",
    iconName: "file-edit",
    roles: ["admin"],
    section: "Absensi",
  },
  {
    label: "Potongan Gaji",
    href: "/admin/deductions",
    iconName: "minus-circle",
    roles: ["admin"],
    section: "Penggajian & Laporan",
  },
  {
    label: "Payroll",
    href: "/admin/payroll",
    iconName: "banknote",
    roles: ["admin"],
    section: "Penggajian & Laporan",
  },
  {
    label: "Laporan PDF",
    href: "/admin/reports",
    iconName: "file-text",
    roles: ["admin"],
    section: "Penggajian & Laporan",
  },
  {
    label: "Absensi Saya",
    href: "/admin/my-attendance",
    iconName: "clock",
    roles: ["admin"],
    section: "Pribadi",
  },
  {
    label: "Slip Gaji Saya",
    href: "/admin/my-payslips",
    iconName: "receipt",
    roles: ["admin"],
    section: "Pribadi",
  },

  // Employee
  {
    label: "Dashboard",
    href: "/employee",
    iconName: "layout-dashboard",
    roles: ["employee"],
    section: "Utama",
  },
  {
    label: "Scan QR Absen",
    href: "/employee/scanner",
    iconName: "scan-line",
    roles: ["employee"],
    section: "Kehadiran",
  },
  {
    label: "Riwayat Absensi",
    href: "/employee/my-attendance",
    iconName: "clock",
    roles: ["employee"],
    section: "Kehadiran",
  },
  {
    label: "Slip Gaji Saya",
    href: "/employee/my-payslips",
    iconName: "receipt",
    roles: ["employee"],
    section: "Keuangan",
  },
  {
    label: "Profil Saya",
    href: "/employee/profile",
    iconName: "user",
    roles: ["employee"],
    section: "Akun",
  },
];

export function getNavItemsByRole(role: UserRole): NavItem[] {
  return NAVIGATION_ITEMS.filter((item) => item.roles.includes(role));
}
