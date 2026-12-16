import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export interface AuditLogInput {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: Json | null;
  newValues?: Json | null;
  description: string;
  ipAddress?: string | null;
}

/**
 * Mencatat aktivitas sensitif ke tabel audit_logs.
 * Gagalnya pencatatan audit tidak memutus proses jika dipanggil non-blocking,
 * namun tetap dicatat di log server untuk investigasi.
 */
export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("audit_logs").insert({
      user_id: input.userId ?? null,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId ?? null,
      old_values: input.oldValues ?? null,
      new_values: input.newValues ?? null,
      description: input.description,
      ip_address: input.ipAddress ?? null,
    });

    if (error) {
      console.error("[AuditLog] Gagal mencatat audit log:", error.message);
    }
  } catch (err) {
    console.error("[AuditLog] Kesalahan tak terduga:", err);
  }
}
