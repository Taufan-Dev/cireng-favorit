-- 0005_attendance_sessions.sql
-- Menyimpan jadwal dan status sesi absensi.

CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_name VARCHAR(150) NOT NULL CHECK (length(trim(session_name)) > 0),
  work_date DATE NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  check_in_deadline TIMESTAMPTZ NOT NULL,
  status public.attendance_session_status NOT NULL DEFAULT 'scheduled',
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  opened_at TIMESTAMPTZ NULL,
  closed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_session_time_order CHECK (end_time >= start_time),
  CONSTRAINT chk_session_deadline_range CHECK (
    check_in_deadline >= start_time AND check_in_deadline <= end_time
  )
);
