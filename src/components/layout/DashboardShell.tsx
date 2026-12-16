"use client";

import * as React from "react";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { MobileNav } from "./MobileNav";

export interface DashboardShellProps {
  user: AuthenticatedUser;
  pageTitle?: string;
  children: React.ReactNode;
}

export function DashboardShell({
  user,
  pageTitle,
  children,
}: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-background text-text-primary">
      <Sidebar
        role={user.role}
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Header
          user={user}
          pageTitle={pageTitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 lg:pb-8">
          <div className="mx-auto max-w-7xl space-y-5">{children}</div>
        </main>
      </div>

      <MobileNav role={user.role} />
    </div>
  );
}
