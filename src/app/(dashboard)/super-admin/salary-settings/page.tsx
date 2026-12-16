import { requireRole } from "@/lib/auth/guards";
import { getSalaryManagementData } from "@/features/salary/actions";
import { SalaryManagementClient } from "@/features/salary/SalaryManagementClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminSalarySettingsPage() {
  await requireRole(["super_admin"]);
  const { overviews, histories, error } = await getSalaryManagementData();

  if (error) {
    return (
      <ErrorState
        title="Gagal Memuat Pengaturan Gaji"
        description={error}
      />
    );
  }

  return (
    <SalaryManagementClient overviews={overviews} histories={histories} />
  );
}
