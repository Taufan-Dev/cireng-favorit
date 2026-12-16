import { requireRole } from "@/lib/auth/guards";
import { listManagedUsers } from "@/features/users/actions";
import { UserManagementClient } from "@/features/users/UserManagementClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminUsersPage() {
  const currentUser = await requireRole(["super_admin"]);
  const { users, employees, error } = await listManagedUsers();

  if (error) {
    return (
      <ErrorState
        title="Gagal Memuat Manajemen Akun"
        description={error}
      />
    );
  }

  return (
    <UserManagementClient
      initialUsers={users}
      employees={employees}
      currentUserId={currentUser.id}
    />
  );
}
