import { requireRole } from "@/lib/auth/guards";
import { listPayrollsAndDailyEarningsData } from "@/features/payroll/actions";
import { ReportsCenterClient } from "@/features/reports/ReportsCenterClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminReportsPage() {
  await requireRole(["super_admin"]);
  const data = await listPayrollsAndDailyEarningsData();

  if (data.error) {
    return (
      <ErrorState title="Gagal Memuat Laporan" description={data.error} />
    );
  }

  return (
    <ReportsCenterClient
      payrolls={data.payrolls.map((p) => ({
        id: p.id,
        periodStart: p.periodStart,
        periodEnd: p.periodEnd,
        status: p.status,
      }))}
      employees={data.employees}
    />
  );
}
