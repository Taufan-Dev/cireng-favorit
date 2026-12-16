import { Suspense } from "react";
import { requireRole } from "@/lib/auth/guards";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CardSkeleton } from "@/components/ui";

async function SuperAdminProtectedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["super_admin"]);
  return <DashboardShell user={user}>{children}</DashboardShell>;
}

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <CardSkeleton />
        </div>
      }
    >
      <SuperAdminProtectedShell>{children}</SuperAdminProtectedShell>
    </Suspense>
  );
}
