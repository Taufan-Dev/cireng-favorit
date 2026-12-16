-- 0006_attendance_records.sql
-- Menyimpan rekap absensi per karyawan per sesi.

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE RESTRICT,
  status public.attendance_status NOT NULL,
  check_in_at TIMESTAMPTZ NULL,
  check_out_at TIMESTAMPTZ NULL,
  late_minutes INTEGER NOT NULL DEFAULT 0 CHECK (late_minutes >= 0),
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_attendance_employee_session UNIQUE (employee_id, session_id),
  CONSTRAINT chk_attendance_checkout_after_checkin CHECK (
    check_out_at IS NULL OR (check_in_at IS NOT NULL AND check_out_at >= check_in_at)
  )
);
