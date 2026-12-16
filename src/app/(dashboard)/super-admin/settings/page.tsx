import { requireRole } from "@/lib/auth/guards";
import { ProfileManagementClient } from "@/features/auth/ProfileManagementClient";

export default async function SuperAdminSettingsPage() {
  const user = await requireRole(["super_admin"]);
  return <ProfileManagementClient user={user} />;
}
