import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { getEmployeeDetailById } from "@/features/employees/actions";
import { EmployeeDetailClient } from "@/features/employees/EmployeeDetailClient";
import { ErrorState } from "@/components/ui";

export default async function AdminEmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["admin"]);
  const { id } = await params;

  const result = await getEmployeeDetailById(id);

  if (result.error === "Data karyawan tidak ditemukan.") {
    notFound();
  }

  if (result.error || !result.data) {
    return (
      <ErrorState
        title="Gagal Memuat Detail Karyawan"
        description={result.error}
      />
    );
  }

  return (
    <EmployeeDetailClient
      backHref="/admin/employees"
      detail={result.data}
      linkableProfiles={result.linkableProfiles}
    />
  );
}
