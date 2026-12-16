import {
  Banknote,
  CalendarClock,
  ClipboardList,
  Clock,
  FileEdit,
  FileText,
  LayoutDashboard,
  MinusCircle,
  QrCode,
  Receipt,
  ScanLine,
  Settings,
  ShieldAlert,
  User,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import type { NavItem } from "@/types";

const iconMap = {
  "layout-dashboard": LayoutDashboard,
  users: Users,
  "user-check": UserCheck,
  wallet: Wallet,
  "minus-circle": MinusCircle,
  "calendar-clock": CalendarClock,
  "qr-code": QrCode,
  "clipboard-list": ClipboardList,
  "file-edit": FileEdit,
  banknote: Banknote,
  "file-text": FileText,
  "shield-alert": ShieldAlert,
  "scan-line": ScanLine,
  clock: Clock,
  receipt: Receipt,
  settings: Settings,
  user: User,
} as const;

export function NavIcon({
  name,
  className = "h-4 w-4 shrink-0",
}: {
  name: NavItem["iconName"];
  className?: string;
}) {
  const IconComponent = iconMap[name];
  return <IconComponent className={className} />;
}
