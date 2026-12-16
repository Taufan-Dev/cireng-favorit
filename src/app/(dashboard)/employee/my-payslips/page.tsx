import { requireRole } from "@/lib/auth/guards";
import { getEmployeePayslipsData } from "@/features/payroll/actions";
import { MyPayslipsClient } from "@/features/payroll/MyPayslipsClient";
import { ErrorState } from "@/components/ui";

export default async function EmployeeMyPayslipsPage() {
  await requireRole(["employee"]);
  const data = await getEmployeePayslipsData();

  if (data.error) {
    return (
      <ErrorState
        title="Slip Gaji Tidak Tersedia"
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
