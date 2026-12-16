"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu, User as UserIcon } from "lucide-react";
import { Dropdown } from "@/components/ui/Dropdown";
import { Badge } from "@/components/ui/Badge";
import { NAVIGATION_ITEMS, ROLE_LABELS } from "@/lib/constants/navigation";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { logoutAction } from "@/features/auth/actions";

export interface HeaderProps {
  user: AuthenticatedUser;
  pageTitle?: string;
  onOpenMobileMenu: () => void;
}

export function Header({
  user,
  pageTitle,
  onOpenMobileMenu,
}: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isLoggingOut, startLogout] = React.useTransition();

  const resolvedTitle = React.useMemo(() => {
    if (pageTitle) return pageTitle;
    const match = NAVIGATION_ITEMS.find(
      (item) => item.roles.includes(user.role) && item.href === pathname
    );
    if (match) return match.label;
    return `Dashboard ${ROLE_LABELS[user.role]}`;
  }, [pageTitle, pathname, user.role]);

  const profileHref = React.useMemo(() => {
    if (user.role === "super_admin") return "/super-admin/settings";
    if (user.role === "admin") return "/admin/profile";
    return "/employee/profile";
  }, [user.role]);

  const initials = user.fullName
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-text-primary hover:bg-surface-muted lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-text-primary sm:text-lg">
            {resolvedTitle}
          </h1>
          <p className="hidden text-xs text-text-secondary sm:block">
            Sistem Absensi & Penggajian UMKM Cireng Favorit
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Badge variant="primary" className="hidden sm:inline-flex">
          {ROLE_LABELS[user.role]}
        </Badge>

        <Dropdown
          align="right"
          trigger={
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-left transition-colors hover:bg-surface-muted cursor-pointer"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white shrink-0">
                {initials || "CF"}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-semibold text-text-primary max-w-36 truncate">
                  {user.fullName}
                </p>
                <p className="text-[11px] text-text-secondary max-w-36 truncate">
                  {user.employee?.position ?? ROLE_LABELS[user.role]}
                </p>
              </div>
              <ChevronDown className="h-4 w-4 text-text-secondary" />
            </button>
          }
          items={[
            {
              label: "Profil & Akun Saya",
              icon: <UserIcon className="h-4 w-4 text-text-secondary" />,
              onClick: () => router.push(profileHref),
            },
            {
              label: isLoggingOut ? "Sedang keluar..." : "Keluar",
              icon: <LogOut className="h-4 w-4" />,
              danger: true,
              disabled: isLoggingOut,
              onClick: () => {
                startLogout(async () => {
                  await logoutAction();
                });
              },
            },
          ]}
        />
      </div>
    </header>
  );
}
