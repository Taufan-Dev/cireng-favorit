-- 0014_additional_tables.sql
-- Tabel pendukung sesuai evaluasi Bagian 7.13 PRD:
-- employee_schedules, payroll_policies, payroll_revisions, qr_token_nonces.

CREATE TABLE IF NOT EXISTS public.employee_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  shift_start TIME NOT NULL,
  shift_end TIME NOT NULL,
  grace_minutes INTEGER NOT NULL DEFAULT 0 CHECK (grace_minutes >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_employee_schedule_day UNIQUE (employee_id, day_of_week)
);

CREATE TABLE IF NOT EXISTS public.payroll_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_key VARCHAR(80) UNIQUE NOT NULL,
  policy_name VARCHAR(150) NOT NULL,
  policy_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT NULL,
  updated_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payroll_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_id UUID NOT NULL REFERENCES public.payrolls(id) ON DELETE RESTRICT,
  revision_number INTEGER NOT NULL CHECK (revision_number >= 1),
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  previous_snapshot JSONB NOT NULL,
  revised_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_payroll_revision_number UNIQUE (payroll_id, revision_number)
);

CREATE TABLE IF NOT EXISTS public.qr_token_nonces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  event_type public.attendance_event_type NOT NULL,
  token_time_step BIGINT NOT NULL,
  consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_qr_nonce_consume UNIQUE (employee_id, session_id, event_type, token_time_step)
);
