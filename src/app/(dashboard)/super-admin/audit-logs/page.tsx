import { requireRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  AuditLogsClient,
  type AuditLogRow,
} from "@/features/audit/AuditLogsClient";
import { ErrorState } from "@/components/ui";

export default async function SuperAdminAuditLogsPage() {
  await requireRole(["super_admin"]);
  const supabase = await createSupabaseServerClient();

  const { data: logs, error } = await supabase
    .from("audit_logs")
    .select(
      "id, user_id, action, entity_type, entity_id, old_values, new_values, description, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(150);

  if (error) {
    return (
      <ErrorState
        title="Gagal Memuat Audit Log"
        description={error.message}
      />
    );
  }

  const logRows = logs ?? [];
  const userIds = Array.from(
    new Set(logRows.map((l) => l.user_id).filter(Boolean) as string[])
  );
  const profileMap = new Map<string, { fullName: string; email: string }>();

  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", userIds);
    for (const p of profiles ?? []) {
      profileMap.set(p.id, { fullName: p.full_name, email: p.email });
    }
  }

  const rows: AuditLogRow[] = logRows.map((l) => {
    const actor = l.user_id ? profileMap.get(l.user_id) : undefined;
    return {
      id: l.id,
      actorName: actor?.fullName ?? "Sistem",
      actorEmail: actor?.email ?? "-",
      action: l.action,
      entityType: l.entity_type,
      entityId: l.entity_id,
      description: l.description,
      oldValues: l.old_values,
      newValues: l.new_values,
      createdAt: l.created_at,
    };
  });

  return <AuditLogsClient rows={rows} />;
}
