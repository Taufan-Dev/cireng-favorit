import { requireRole } from "@/lib/auth/guards";
import { listPayrollsAndDailyEarningsData } from "@/features/payroll/actions";
import { PayrollListClient } from "@/features/payroll/PayrollListClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminPayrollPage() {
  await requireRole(["super_admin"]);
  const data = await listPayrollsAndDailyEarningsData();

  if (data.error) {
    return (
      <ErrorState
        title="Gagal Memuat Penggajian"
        description={data.error}
      />
    );
  }

  return (
    <PayrollListClient
      basePath="/super-admin/payroll"
      payrolls={data.payrolls}
      dailyEarnings={data.dailyEarnings}
      employees={data.employees}
    />
  );
}
