-- 0007_attendance_events.sql
-- Menyimpan histori setiap peristiwa absensi (append-only, tidak boleh dihapus).

CREATE TABLE IF NOT EXISTS public.attendance_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_record_id UUID NOT NULL REFERENCES public.attendance_records(id) ON DELETE RESTRICT,
  event_type public.attendance_event_type NOT NULL,
  event_time TIMESTAMPTZ NOT NULL,
  source public.attendance_event_source NOT NULL,
  token_time_step BIGINT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
