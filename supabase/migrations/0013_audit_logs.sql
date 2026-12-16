-- 0013_audit_logs.sql
-- Mencatat jejak audit seluruh perubahan penting sistem (append-only).

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id UUID NULL,
  old_values JSONB NULL,
  new_values JSONB NULL,
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  ip_address INET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
