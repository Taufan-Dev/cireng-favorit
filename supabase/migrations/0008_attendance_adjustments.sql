-- 0008_attendance_adjustments.sql
-- Menyimpan histori koreksi absensi dengan alasan wajib.

CREATE TABLE IF NOT EXISTS public.attendance_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_record_id UUID NOT NULL REFERENCES public.attendance_records(id) ON DELETE RESTRICT,
  previous_status VARCHAR(30) NOT NULL,
  new_status VARCHAR(30) NOT NULL,
  previous_check_in TIMESTAMPTZ NULL,
  new_check_in TIMESTAMPTZ NULL,
  previous_check_out TIMESTAMPTZ NULL,
  new_check_out TIMESTAMPTZ NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  adjusted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
