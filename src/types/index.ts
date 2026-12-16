export type UserRole = "super_admin" | "admin" | "employee";

export type EmploymentStatus = "active" | "inactive" | "resigned";

export type AttendanceSessionStatus =
  | "scheduled"
  | "open"
  | "closed"
  | "cancelled";

export type AttendanceStatus =
  | "present"
  | "late"
  | "absent"
  | "permission"
  | "sick";

export type DeductionType = "late" | "absence" | "loan" | "other";

export type DeductionStatus = "pending" | "applied" | "void";

export type PayrollStatus = "draft" | "reviewed" | "published" | "revised";

export interface NavItem {
  label: string;
  href: string;
  iconName:
    | "layout-dashboard"
    | "users"
    | "user-check"
    | "wallet"
    | "minus-circle"
    | "calendar-clock"
    | "qr-code"
    | "clipboard-list"
    | "file-edit"
    | "banknote"
    | "file-text"
    | "shield-alert"
    | "scan-line"
    | "clock"
    | "receipt"
    | "settings"
    | "user";
  roles: UserRole[];
  section?: string;
  badge?: string;
}

export interface DemoUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  position: string;
  employeeCode?: string;
}
