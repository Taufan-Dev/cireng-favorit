"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { getNavItemsByRole } from "@/lib/constants/navigation";
import type { UserRole } from "@/types";
import { NavIcon } from "./NavIcon";

export interface MobileNavProps {
  role: UserRole;
}

/**
 * Bottom navigation bar untuk akses cepat di layar mobile (maksimal 4 item utama).
 */
export function MobileNav({ role }: MobileNavProps) {
  const pathname = usePathname();
  const quickItems = React.useMemo(() => {
    const items = getNavItemsByRole(role);
    if (role === "employee") {
      return items.slice(0, 4);
    }
    return items.slice(0, 4);
  }, [role]);

  const isActive = (href: string) => {
    if (
      href === "/super-admin" ||
      href === "/admin" ||
      href === "/employee"
    ) {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="Navigasi cepat mobile"
      className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface/95 backdrop-blur-xs lg:hidden"
    >
      <ul className="grid grid-cols-4 h-16">
        {quickItems.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-text-secondary hover:text-text-primary"
                )}
              >
                <NavIcon name={item.iconName} className="h-5 w-5" />
                <span className="truncate max-w-[72px]">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
