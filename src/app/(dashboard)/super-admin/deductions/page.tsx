import { requireRole } from "@/lib/auth/guards";
import { listDeductionsData } from "@/features/deductions/actions";
import { DeductionManagementClient } from "@/features/deductions/DeductionManagementClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminDeductionsPage() {
  await requireRole(["super_admin"]);
  const data = await listDeductionsData({});

  if (data.error) {
    return (
      <ErrorState
        title="Gagal Memuat Manajemen Potongan"
        description={data.error}
      />
    );
  }

  return (
    <DeductionManagementClient
      rows={data.rows}
      employees={data.employees}
      pendingTotal={data.pendingTotal}
      appliedTotal={data.appliedTotal}
    />
  );
}
