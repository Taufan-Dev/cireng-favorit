import { requireRole } from "@/lib/auth/guards";
import { getEmployeePayslipsData } from "@/features/payroll/actions";
import { MyPayslipsClient } from "@/features/payroll/MyPayslipsClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminMyPayslipsPage() {
  await requireRole(["super_admin"]);
  const data = await getEmployeePayslipsData();

  if (data.error) {
    return (
      <ErrorState
        title="Slip Gaji Pribadi Tidak Tersedia"
        description={data.error}
      />
    );
  }

  return (
    <MyPayslipsClient
      runningEstimate={data.runningEstimate}
      publishedPayslips={data.publishedPayslips}
    />
  );
}
