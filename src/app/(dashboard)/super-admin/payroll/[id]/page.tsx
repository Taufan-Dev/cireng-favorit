import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { getPayrollDetailData } from "@/features/payroll/actions";
import { PayrollDetailClient } from "@/features/payroll/PayrollDetailClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminPayrollDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(["super_admin"]);
  const { id } = await params;
  const result = await getPayrollDetailData(id);

  if (result.error === "Data payroll tidak ditemukan.") {
    notFound();
  }
  if (result.error || !result.data) {
    return (
      <ErrorState
        title="Gagal Memuat Detail Payroll"
        description={result.error}
      />
    );
  }

  return (
    <PayrollDetailClient
      backHref="/super-admin/payroll"
      userRole={user.role}
      data={result.data}
    />
  );
}
