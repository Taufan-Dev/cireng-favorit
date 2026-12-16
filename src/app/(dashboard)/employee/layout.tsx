import { Suspense } from "react";
import { requireRole } from "@/lib/auth/guards";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CardSkeleton } from "@/components/ui";

async function EmployeeProtectedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["employee"]);
  return <DashboardShell user={user}>{children}</DashboardShell>;
}

export default function EmployeeLayout({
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
      <EmployeeProtectedShell>{children}</EmployeeProtectedShell>
    </Suspense>
  );
}
