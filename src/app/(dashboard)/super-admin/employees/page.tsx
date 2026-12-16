import { requireRole } from "@/lib/auth/guards";
import { listEmployeesForManagement } from "@/features/employees/actions";
import { EmployeeManagementClient } from "@/features/employees/EmployeeManagementClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminEmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireRole(["super_admin"]);
  const sp = await searchParams;
  const search = sp.q ?? "";
  const status = sp.status ?? "all";
  const page = Number(sp.page ?? "1") || 1;

  const result = await listEmployeesForManagement({
    search,
    status,
    page,
    pageSize: 10,
  });

  if (result.error) {
    return (
      <ErrorState
        title="Gagal Memuat Data Karyawan"
        description={result.error}
      />
    );
  }

  return (
    <EmployeeManagementClient
      basePath="/super-admin/employees"
      rows={result.rows}
      totalItems={result.totalItems}
      currentPage={result.page}
      totalPages={result.totalPages}
      initialSearch={search}
      initialStatus={status}
      linkableProfiles={result.linkableProfiles}
    />
  );
}
