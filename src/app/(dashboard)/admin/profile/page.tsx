import { requireRole } from "@/lib/auth/guards";
import { ProfileManagementClient } from "@/features/auth/ProfileManagementClient";

export default async function AdminProfilePage() {
  const user = await requireRole(["admin"]);
  return <ProfileManagementClient user={user} />;
}
