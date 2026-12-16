"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { QrCode, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getNavItemsByRole, ROLE_LABELS } from "@/lib/constants/navigation";
import type { UserRole } from "@/types";
import { NavIcon } from "./NavIcon";

export interface SidebarProps {
  role: UserRole;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ role, isMobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const navItems = React.useMemo(() => getNavItemsByRole(role), [role]);

  const sections = React.useMemo(() => {
    const map = new Map<string, typeof navItems>();
    for (const item of navItems) {
      const section = item.section ?? "Menu";
      const list = map.get(section) ?? [];
      list.push(item);
      map.set(section, list);
    }
    return Array.from(map.entries());
  }, [navItems]);

  const isActivePath = (href: string) => {
    if (
      href === "/super-admin" ||
      href === "/admin" ||
      href === "/employee"
    ) {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface border-r border-border">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-border px-5 shrink-0">
        <Link
          href={`/${role === "super_admin" ? "super-admin" : role}`}
          className="flex items-center gap-2.5"
          onClick={onCloseMobile}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white shadow-xs">
            <QrCode className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold text-text-primary">
              Cireng Favorit
            </p>
            <p className="text-[11px] font-medium text-text-secondary">
              Attendance & Payroll
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="rounded-lg p-1.5 text-text-secondary hover:bg-surface-muted lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role indicator */}
      <div className="px-4 pt-4 pb-2">
        <div className="rounded-lg bg-primary-soft/70 border border-blue-100 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
            Mode Akses
          </p>
          <p className="text-xs font-semibold text-primary-dark">
            {ROLE_LABELS[role]}
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
        {sections.map(([sectionTitle, items]) => (
          <div key={sectionTitle} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-text-secondary/80">
              {sectionTitle}
            </p>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = isActivePath(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onCloseMobile}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary text-white shadow-xs"
                          : "text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                      )}
                    >
                      <NavIcon name={item.iconName} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer note */}
      <div className="border-t border-border px-4 py-3 text-[11px] text-text-secondary">
        <p className="font-medium text-text-primary">Cireng Favorit v1.0</p>
        <p>Supabase Auth & RLS Aktif</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-200 ease-out lg:hidden",
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
