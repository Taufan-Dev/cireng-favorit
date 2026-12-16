import { requireRole } from "@/lib/auth/guards";
import { ProfileManagementClient } from "@/features/auth/ProfileManagementClient";

export default async function EmployeeProfilePage() {
  const user = await requireRole(["employee"]);
  return <ProfileManagementClient user={user} />;
}
