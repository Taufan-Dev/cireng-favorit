-- 0001_extensions_and_enums.sql
-- Extensions dan enum types inti untuk Cireng Favorit Attendance System.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('super_admin', 'admin', 'employee');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'employment_status') THEN
    CREATE TYPE public.employment_status AS ENUM ('active', 'inactive', 'resigned');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_session_status') THEN
    CREATE TYPE public.attendance_session_status AS ENUM ('scheduled', 'open', 'closed', 'cancelled');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_status') THEN
    CREATE TYPE public.attendance_status AS ENUM ('present', 'late', 'absent', 'permission', 'sick');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_event_type') THEN
    CREATE TYPE public.attendance_event_type AS ENUM ('check_in', 'check_out');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_event_source') THEN
    CREATE TYPE public.attendance_event_source AS ENUM ('qr_scan', 'manual');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'deduction_type') THEN
    CREATE TYPE public.deduction_type AS ENUM ('late', 'absence', 'loan', 'other');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'deduction_status') THEN
    CREATE TYPE public.deduction_status AS ENUM ('pending', 'applied', 'void');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payroll_status') THEN
    CREATE TYPE public.payroll_status AS ENUM ('draft', 'reviewed', 'published', 'revised');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payroll_item_type') THEN
    CREATE TYPE public.payroll_item_type AS ENUM ('earning', 'deduction');
  END IF;
END
$$;

-- 0002_profiles.sql
-- Menyimpan identitas aplikasi dan role pengguna (terhubung 1:1 dengan auth.users).

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL CHECK (length(trim(full_name)) > 0),
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NULL,
  role public.user_role NOT NULL DEFAULT 'employee',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS 'Identitas aplikasi dan role pengguna; tidak menyimpan password.';

-- 0003_employees.sql
-- Menyimpan data induk karyawan (terhubung opsional 0..1:1 dengan profiles).

CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  employee_code VARCHAR(30) UNIQUE NOT NULL CHECK (length(trim(employee_code)) > 0),
  full_name VARCHAR(150) NOT NULL CHECK (length(trim(full_name)) > 0),
  phone VARCHAR(20) NULL,
  address TEXT NULL,
  position VARCHAR(100) NOT NULL CHECK (length(trim(position)) > 0),
  join_date DATE NOT NULL,
  employment_status public.employment_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.employees IS 'Data karyawan; karyawan dengan histori tidak boleh dihapus sembarangan.';

-- 0004_salary_settings.sql
-- Menyimpan histori pengaturan gaji pokok, insentif harian, dan denda keterlambatan per karyawan.

CREATE TABLE IF NOT EXISTS public.salary_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  base_salary NUMERIC(15,2) NOT NULL CHECK (base_salary >= 0),
  daily_incentive NUMERIC(15,2) NOT NULL CHECK (daily_incentive >= 0),
  late_penalty_per_minute NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (late_penalty_per_minute >= 0),
  effective_from DATE NOT NULL,
  effective_until DATE NULL,
  notes TEXT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_salary_effective_dates CHECK (
    effective_until IS NULL OR effective_until >= effective_from
  )
);

COMMENT ON TABLE public.salary_settings IS 'Histori pengaturan gaji & insentif yang dikelola oleh Super Admin.';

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

-- 0009_deduction_entries.sql
-- Mencatat transaksi potongan gaji dengan alasan & pencatat wajib.

CREATE TABLE IF NOT EXISTS public.deduction_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  deduction_type public.deduction_type NOT NULL,
  title VARCHAR(150) NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  deduction_date DATE NOT NULL,
  payroll_period_start DATE NULL,
  payroll_period_end DATE NULL,
  status public.deduction_status NOT NULL DEFAULT 'pending',
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_deduction_period_range CHECK (
    payroll_period_start IS NULL
    OR payroll_period_end IS NULL
    OR payroll_period_end >= payroll_period_start
  )
);

-- 0010_payrolls.sql
-- Menyimpan periode penggajian dan ringkasan agregat.

CREATE TABLE IF NOT EXISTS public.payrolls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  status public.payroll_status NOT NULL DEFAULT 'draft',
  total_employees INTEGER NOT NULL DEFAULT 0 CHECK (total_employees >= 0),
  total_base_salary NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_base_salary >= 0),
  total_incentive NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_incentive >= 0),
  total_deductions NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_deductions >= 0),
  grand_total NUMERIC(15,2) NOT NULL DEFAULT 0,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reviewed_by UUID NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  published_by UUID NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  published_at TIMESTAMPTZ NULL,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_payroll_period_range CHECK (period_end >= period_start)
);

-- 0011_payroll_details.sql
-- Menyimpan perhitungan gaji dan snapshot per karyawan per periode payroll.

CREATE TABLE IF NOT EXISTS public.payroll_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_id UUID NOT NULL REFERENCES public.payrolls(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  base_salary_snapshot NUMERIC(15,2) NOT NULL CHECK (base_salary_snapshot >= 0),
  daily_incentive_snapshot NUMERIC(15,2) NOT NULL CHECK (daily_incentive_snapshot >= 0),
  eligible_days INTEGER NOT NULL DEFAULT 0 CHECK (eligible_days >= 0),
  total_late_minutes INTEGER NOT NULL DEFAULT 0 CHECK (total_late_minutes >= 0),
  total_base_salary NUMERIC(15,2) NOT NULL CHECK (total_base_salary >= 0),
  total_incentive NUMERIC(15,2) NOT NULL CHECK (total_incentive >= 0),
  total_deductions NUMERIC(15,2) NOT NULL CHECK (total_deductions >= 0),
  net_salary NUMERIC(15,2) NOT NULL,
  calculation_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_payroll_details_payroll_employee UNIQUE (payroll_id, employee_id)
);

-- 0012_payroll_items.sql
-- Menyimpan rincian komponen penghasilan dan potongan pada setiap slip gaji.

CREATE TABLE IF NOT EXISTS public.payroll_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_detail_id UUID NOT NULL REFERENCES public.payroll_details(id) ON DELETE CASCADE,
  deduction_entry_id UUID NULL REFERENCES public.deduction_entries(id) ON DELETE RESTRICT,
  item_type public.payroll_item_type NOT NULL,
  category VARCHAR(50) NOT NULL,
  title VARCHAR(150) NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  quantity NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit_amount NUMERIC(15,2) NOT NULL CHECK (unit_amount >= 0),
  amount NUMERIC(15,2) NOT NULL CHECK (amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

-- 0015_constraints_and_triggers.sql
-- Constraints lanjutan, trigger updated_at, proteksi immutable log, dan sinkronisasi auth user.

-- 1. Cegah rentang effective_from..effective_until saling tumpang tindih pada karyawan yang sama
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'excl_salary_settings_no_overlap'
  ) THEN
    ALTER TABLE public.salary_settings
      ADD CONSTRAINT excl_salary_settings_no_overlap
      EXCLUDE USING gist (
        employee_id WITH =,
        daterange(effective_from, COALESCE(effective_until, 'infinity'::date), '[]') WITH &&
      );
  END IF;
END
$$;

-- 2. Cegah potongan diterapkan dua kali pada payroll_items
CREATE UNIQUE INDEX IF NOT EXISTS uq_payroll_items_deduction_once
  ON public.payroll_items (deduction_entry_id)
  WHERE deduction_entry_id IS NOT NULL;

-- 3. Cegah payroll duplikat aktif pada periode yang sama (kecuali status revised)
CREATE UNIQUE INDEX IF NOT EXISTS uq_payrolls_active_period
  ON public.payrolls (period_start, period_end)
  WHERE status <> 'revised';

-- 4. Fungsi & trigger updated_at otomatis
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_employees_updated_at ON public.employees;
CREATE TRIGGER trg_employees_updated_at
  BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_attendance_sessions_updated_at ON public.attendance_sessions;
CREATE TRIGGER trg_attendance_sessions_updated_at
  BEFORE UPDATE ON public.attendance_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_attendance_records_updated_at ON public.attendance_records;
CREATE TRIGGER trg_attendance_records_updated_at
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_deduction_entries_updated_at ON public.deduction_entries;
CREATE TRIGGER trg_deduction_entries_updated_at
  BEFORE UPDATE ON public.deduction_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payrolls_updated_at ON public.payrolls;
CREATE TRIGGER trg_payrolls_updated_at
  BEFORE UPDATE ON public.payrolls
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payroll_details_updated_at ON public.payroll_details;
CREATE TRIGGER trg_payroll_details_updated_at
  BEFORE UPDATE ON public.payroll_details
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_employee_schedules_updated_at ON public.employee_schedules;
CREATE TRIGGER trg_employee_schedules_updated_at
  BEFORE UPDATE ON public.employee_schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payroll_policies_updated_at ON public.payroll_policies;
CREATE TRIGGER trg_payroll_policies_updated_at
  BEFORE UPDATE ON public.payroll_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Proteksi tabel append-only (attendance_events & audit_logs tidak boleh diubah/dihapus)
CREATE OR REPLACE FUNCTION public.prevent_immutable_table_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Tabel % bersifat append-only dan tidak dapat diubah atau dihapus.', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendance_events_immutable ON public.attendance_events;
CREATE TRIGGER trg_attendance_events_immutable
  BEFORE UPDATE OR DELETE ON public.attendance_events
  FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_table_mutation();

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_table_mutation();

-- 6. Trigger sinkronisasi otomatis saat user baru dibuat di auth.users
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_role public.user_role;
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Pengguna'), '@', 1)
  );

  -- Default role selalu 'employee'; role lebih tinggi hanya dapat ditetapkan secara eksplisit oleh server/admin terotorisasi.
  v_role := 'employee';
  IF NEW.raw_app_meta_data ? 'role'
     AND (NEW.raw_app_meta_data ->> 'role') IN ('super_admin', 'admin', 'employee') THEN
    v_role := (NEW.raw_app_meta_data ->> 'role')::public.user_role;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (NEW.id, v_full_name, COALESCE(NEW.email, ''), v_role, TRUE)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 0016_indexes.sql
-- Indexes sesuai Bagian 7.16 PRD untuk optimasi query & menghindari full table scan.

CREATE INDEX IF NOT EXISTS idx_profiles_role
  ON public.profiles (role);

CREATE INDEX IF NOT EXISTS idx_employees_employee_code
  ON public.employees (employee_code);

CREATE INDEX IF NOT EXISTS idx_employees_employment_status
  ON public.employees (employment_status);

CREATE INDEX IF NOT EXISTS idx_salary_settings_employee_effective
  ON public.salary_settings (employee_id, effective_from DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_work_date
  ON public.attendance_sessions (work_date);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_status
  ON public.attendance_sessions (status);

CREATE INDEX IF NOT EXISTS idx_attendance_records_employee_id
  ON public.attendance_records (employee_id);

CREATE INDEX IF NOT EXISTS idx_attendance_records_session_id
  ON public.attendance_records (session_id);

CREATE INDEX IF NOT EXISTS idx_attendance_records_status
  ON public.attendance_records (status);

CREATE INDEX IF NOT EXISTS idx_attendance_events_record_id
  ON public.attendance_events (attendance_record_id);

CREATE INDEX IF NOT EXISTS idx_attendance_adjustments_record_id
  ON public.attendance_adjustments (attendance_record_id);

CREATE INDEX IF NOT EXISTS idx_deduction_entries_employee_id
  ON public.deduction_entries (employee_id);

CREATE INDEX IF NOT EXISTS idx_deduction_entries_deduction_date
  ON public.deduction_entries (deduction_date);

CREATE INDEX IF NOT EXISTS idx_deduction_entries_status
  ON public.deduction_entries (status);

CREATE INDEX IF NOT EXISTS idx_payrolls_period_start
  ON public.payrolls (period_start);

CREATE INDEX IF NOT EXISTS idx_payrolls_period_end
  ON public.payrolls (period_end);

CREATE INDEX IF NOT EXISTS idx_payroll_details_payroll_id
  ON public.payroll_details (payroll_id);

CREATE INDEX IF NOT EXISTS idx_payroll_details_employee_id
  ON public.payroll_details (employee_id);

CREATE INDEX IF NOT EXISTS idx_payroll_items_payroll_detail_id
  ON public.payroll_items (payroll_detail_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id
  ON public.audit_logs (user_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON public.audit_logs (entity_type, entity_id);

-- 0017_rls_policies.sql
-- Mengaktifkan Row Level Security (RLS) pada seluruh tabel operasional
-- serta mendefinisikan helper otorisasi dan kebijakan akses berbasis role.

-- 1. Helper functions (SECURITY DEFINER agar dapat memeriksa role tanpa rekursi RLS)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_employee_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.id
  FROM public.employees e
  INNER JOIN public.profiles p ON p.id = e.profile_id
  WHERE e.profile_id = auth.uid()
    AND p.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() = 'super_admin', FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() IN ('super_admin', 'admin'), FALSE);
$$;

-- Trigger pengaman tambahan: mencegah Admin atau Employee mengubah role/is_active diri sendiri atau Super Admin
CREATE OR REPLACE FUNCTION public.guard_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role public.user_role;
BEGIN
  -- Izinkan jika dijalankan dari koneksi service_role / postgres internal (auth.uid() IS NULL)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.get_my_role();

  IF v_actor_role IS DISTINCT FROM 'super_admin' THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Hanya Super Admin yang dapat mengubah role pengguna.';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Hanya Super Admin yang dapat mengaktifkan atau menonaktifkan akun.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_escalation ON public.profiles;
CREATE TRIGGER trg_guard_profile_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_privilege_escalation();

-- 2. Aktifkan RLS pada seluruh tabel
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deduction_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payrolls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_token_nonces ENABLE ROW LEVEL SECURITY;

-- 3. RLS: profiles
DROP POLICY IF EXISTS profiles_select_policy ON public.profiles;
CREATE POLICY profiles_select_policy ON public.profiles
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (public.get_my_role() = 'admin' AND role <> 'super_admin')
    OR id = auth.uid()
  );

DROP POLICY IF EXISTS profiles_insert_policy ON public.profiles;
CREATE POLICY profiles_insert_policy ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS profiles_update_policy ON public.profiles;
CREATE POLICY profiles_update_policy ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR id = auth.uid()
  )
  WITH CHECK (
    public.is_super_admin()
    OR id = auth.uid()
  );

-- 4. RLS: employees
DROP POLICY IF EXISTS employees_select_policy ON public.employees;
CREATE POLICY employees_select_policy ON public.employees
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR profile_id = auth.uid()
  );

DROP POLICY IF EXISTS employees_insert_policy ON public.employees;
CREATE POLICY employees_insert_policy ON public.employees
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS employees_update_policy ON public.employees;
CREATE POLICY employees_update_policy ON public.employees
  FOR UPDATE TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

-- 5. RLS: salary_settings (hanya Super Admin dapat membuat/mengubah; Admin hanya baca)
DROP POLICY IF EXISTS salary_settings_select_policy ON public.salary_settings;
CREATE POLICY salary_settings_select_policy ON public.salary_settings
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS salary_settings_insert_policy ON public.salary_settings;
CREATE POLICY salary_settings_insert_policy ON public.salary_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS salary_settings_update_policy ON public.salary_settings;
CREATE POLICY salary_settings_update_policy ON public.salary_settings
  FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 6. RLS: attendance_sessions
DROP POLICY IF EXISTS attendance_sessions_select_policy ON public.attendance_sessions;
CREATE POLICY attendance_sessions_select_policy ON public.attendance_sessions
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR (
      public.get_my_role() = 'employee'
      AND (
        status = 'open'
        OR EXISTS (
          SELECT 1 FROM public.attendance_records ar
          WHERE ar.session_id = attendance_sessions.id
            AND ar.employee_id = public.get_my_employee_id()
        )
      )
    )
  );

DROP POLICY IF EXISTS attendance_sessions_insert_policy ON public.attendance_sessions;
CREATE POLICY attendance_sessions_insert_policy ON public.attendance_sessions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS attendance_sessions_update_policy ON public.attendance_sessions;
CREATE POLICY attendance_sessions_update_policy ON public.attendance_sessions
  FOR UPDATE TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

-- 7. RLS: attendance_records
DROP POLICY IF EXISTS attendance_records_select_policy ON public.attendance_records;
CREATE POLICY attendance_records_select_policy ON public.attendance_records
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  );

DROP POLICY IF EXISTS attendance_records_insert_policy ON public.attendance_records;
CREATE POLICY attendance_records_insert_policy ON public.attendance_records
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  );

DROP POLICY IF EXISTS attendance_records_update_policy ON public.attendance_records;
CREATE POLICY attendance_records_update_policy ON public.attendance_records
  FOR UPDATE TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  )
  WITH CHECK (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  );

-- 8. RLS: attendance_events (append-only)
DROP POLICY IF EXISTS attendance_events_select_policy ON public.attendance_events;
CREATE POLICY attendance_events_select_policy ON public.attendance_events
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.attendance_records ar
      WHERE ar.id = attendance_events.attendance_record_id
        AND ar.employee_id = public.get_my_employee_id()
    )
  );

DROP POLICY IF EXISTS attendance_events_insert_policy ON public.attendance_events;
CREATE POLICY attendance_events_insert_policy ON public.attendance_events
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin_or_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.attendance_records ar
      WHERE ar.id = attendance_events.attendance_record_id
        AND ar.employee_id = public.get_my_employee_id()
    )
  );

-- 9. RLS: attendance_adjustments
DROP POLICY IF EXISTS attendance_adjustments_select_policy ON public.attendance_adjustments;
CREATE POLICY attendance_adjustments_select_policy ON public.attendance_adjustments
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS attendance_adjustments_insert_policy ON public.attendance_adjustments;
CREATE POLICY attendance_adjustments_insert_policy ON public.attendance_adjustments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super_admin());

-- 10. RLS: deduction_entries (tidak boleh diubah langsung jika sudah applied)
DROP POLICY IF EXISTS deduction_entries_select_policy ON public.deduction_entries;
CREATE POLICY deduction_entries_select_policy ON public.deduction_entries
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  );

DROP POLICY IF EXISTS deduction_entries_insert_policy ON public.deduction_entries;
CREATE POLICY deduction_entries_insert_policy ON public.deduction_entries
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS deduction_entries_update_policy ON public.deduction_entries;
CREATE POLICY deduction_entries_update_policy ON public.deduction_entries
  FOR UPDATE TO authenticated
  USING (
    public.is_admin_or_super_admin()
    AND status = 'pending'
  )
  WITH CHECK (public.is_admin_or_super_admin());

-- 11. RLS: payrolls (pakai SECURITY DEFINER helper untuk mencegah rekursi silang)
CREATE OR REPLACE FUNCTION public.can_employee_view_payroll(p_payroll_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payroll_details pd
    WHERE pd.payroll_id = p_payroll_id
      AND pd.employee_id = public.get_my_employee_id()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_payroll_published_or_revised(p_payroll_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payrolls p
    WHERE p.id = p_payroll_id
      AND p.status IN ('published', 'revised')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_payroll_editable_by_admin(p_payroll_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payrolls p
    WHERE p.id = p_payroll_id
      AND p.status IN ('draft', 'reviewed')
  );
$$;

CREATE OR REPLACE FUNCTION public.can_employee_view_payroll_item(p_payroll_detail_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payroll_details pd
    INNER JOIN public.payrolls p ON p.id = pd.payroll_id
    WHERE pd.id = p_payroll_detail_id
      AND pd.employee_id = public.get_my_employee_id()
      AND p.status IN ('published', 'revised')
  );
$$;

DROP POLICY IF EXISTS payrolls_select_policy ON public.payrolls;
CREATE POLICY payrolls_select_policy ON public.payrolls
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR (
      status IN ('published', 'revised')
      AND public.can_employee_view_payroll(id)
    )
  );

DROP POLICY IF EXISTS payrolls_insert_policy ON public.payrolls;
CREATE POLICY payrolls_insert_policy ON public.payrolls
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS payrolls_update_policy ON public.payrolls;
CREATE POLICY payrolls_update_policy ON public.payrolls
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR (public.get_my_role() = 'admin' AND status IN ('draft', 'reviewed'))
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.get_my_role() = 'admin' AND status IN ('draft', 'reviewed'))
  );

-- 12. RLS: payroll_details (Employee hanya baca milik sendiri yang sudah published/revised)
DROP POLICY IF EXISTS payroll_details_select_policy ON public.payroll_details;
CREATE POLICY payroll_details_select_policy ON public.payroll_details
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR (
      employee_id = public.get_my_employee_id()
      AND public.is_payroll_published_or_revised(payroll_id)
    )
  );

DROP POLICY IF EXISTS payroll_details_insert_policy ON public.payroll_details;
CREATE POLICY payroll_details_insert_policy ON public.payroll_details
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS payroll_details_update_policy ON public.payroll_details;
CREATE POLICY payroll_details_update_policy ON public.payroll_details
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR (
      public.get_my_role() = 'admin'
      AND public.is_payroll_editable_by_admin(payroll_id)
    )
  )
  WITH CHECK (public.is_admin_or_super_admin());

-- 13. RLS: payroll_items
DROP POLICY IF EXISTS payroll_items_select_policy ON public.payroll_items;
CREATE POLICY payroll_items_select_policy ON public.payroll_items
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR public.can_employee_view_payroll_item(payroll_detail_id)
  );

DROP POLICY IF EXISTS payroll_items_insert_policy ON public.payroll_items;
CREATE POLICY payroll_items_insert_policy ON public.payroll_items
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super_admin());

-- 14. RLS: audit_logs (Employee tidak dapat mengakses; Admin tidak dapat membaca/mengubah/menghapus)
DROP POLICY IF EXISTS audit_logs_select_policy ON public.audit_logs;
CREATE POLICY audit_logs_select_policy ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS audit_logs_insert_policy ON public.audit_logs;
CREATE POLICY audit_logs_insert_policy ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin_or_super_admin()
    AND (user_id IS NULL OR user_id = auth.uid())
  );

-- 15. RLS: employee_schedules
DROP POLICY IF EXISTS employee_schedules_select_policy ON public.employee_schedules;
CREATE POLICY employee_schedules_select_policy ON public.employee_schedules
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  );

DROP POLICY IF EXISTS employee_schedules_manage_policy ON public.employee_schedules;
CREATE POLICY employee_schedules_manage_policy ON public.employee_schedules
  FOR ALL TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

-- 16. RLS: payroll_policies
DROP POLICY IF EXISTS payroll_policies_select_policy ON public.payroll_policies;
CREATE POLICY payroll_policies_select_policy ON public.payroll_policies
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS payroll_policies_manage_policy ON public.payroll_policies;
CREATE POLICY payroll_policies_manage_policy ON public.payroll_policies
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 17. RLS: payroll_revisions
DROP POLICY IF EXISTS payroll_revisions_select_policy ON public.payroll_revisions;
CREATE POLICY payroll_revisions_select_policy ON public.payroll_revisions
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS payroll_revisions_insert_policy ON public.payroll_revisions;
CREATE POLICY payroll_revisions_insert_policy ON public.payroll_revisions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

-- 18. RLS: qr_token_nonces
DROP POLICY IF EXISTS qr_token_nonces_select_policy ON public.qr_token_nonces;
CREATE POLICY qr_token_nonces_select_policy ON public.qr_token_nonces
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  );

DROP POLICY IF EXISTS qr_token_nonces_insert_policy ON public.qr_token_nonces;
CREATE POLICY qr_token_nonces_insert_policy ON public.qr_token_nonces
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  );

-- 0018_api_grants.sql
-- Memberikan hak akses schema & tabel pada role API Supabase (authenticated & service_role).
-- Diperlukan pada project Supabase baru yang menonaktifkan default auto-grant di schema public.
-- Pembatasan per-baris dan per-role tetap ditegakkan oleh RLS (0017) serta trigger proteksi (0015 & 0017).

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

-- 0019_daily_earnings.sql
-- Menyimpan insentif harian bervariasi, bonus harian, override gaji harian,
-- serta tambahan penghasilan (mis. bantu packing, uang mes) sebelum payroll diterbitkan.

CREATE TABLE IF NOT EXISTS public.daily_earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  work_date DATE NOT NULL,
  entry_type VARCHAR(30) NOT NULL CHECK (
    entry_type IN ('daily_incentive', 'daily_bonus', 'extra_earning')
  ),
  title VARCHAR(150) NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT NULL,
  daily_wage_override NUMERIC(15,2) NULL CHECK (
    daily_wage_override IS NULL OR daily_wage_override >= 0
  ),
  amount NUMERIC(15,2) NOT NULL CHECK (amount >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'applied', 'void')
  ),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_daily_earnings_employee_date
  ON public.daily_earnings (employee_id, work_date);

CREATE INDEX IF NOT EXISTS idx_daily_earnings_status
  ON public.daily_earnings (status);

DROP TRIGGER IF EXISTS trg_daily_earnings_updated_at ON public.daily_earnings;
CREATE TRIGGER trg_daily_earnings_updated_at
  BEFORE UPDATE ON public.daily_earnings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.daily_earnings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS daily_earnings_select_policy ON public.daily_earnings;
CREATE POLICY daily_earnings_select_policy ON public.daily_earnings
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR employee_id = public.get_my_employee_id()
  );

DROP POLICY IF EXISTS daily_earnings_insert_policy ON public.daily_earnings;
CREATE POLICY daily_earnings_insert_policy ON public.daily_earnings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS daily_earnings_update_policy ON public.daily_earnings;
CREATE POLICY daily_earnings_update_policy ON public.daily_earnings
  FOR UPDATE TO authenticated
  USING (
    public.is_admin_or_super_admin()
    AND status = 'pending'
  )
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS daily_earnings_delete_policy ON public.daily_earnings;
CREATE POLICY daily_earnings_delete_policy ON public.daily_earnings
  FOR DELETE TO authenticated
  USING (
    public.is_admin_or_super_admin()
    AND status = 'pending'
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_earnings TO authenticated;
GRANT ALL ON public.daily_earnings TO service_role;

-- 0020_fix_payrolls_rls_recursion.sql
-- Memperbaiki circular recursion pada RLS policy antara tabel payrolls dan payroll_details
-- dengan memindahkan pengecekan relasi lintas-tabel ke fungsi SECURITY DEFINER.

CREATE OR REPLACE FUNCTION public.can_employee_view_payroll(p_payroll_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payroll_details pd
    WHERE pd.payroll_id = p_payroll_id
      AND pd.employee_id = public.get_my_employee_id()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_payroll_published_or_revised(p_payroll_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payrolls p
    WHERE p.id = p_payroll_id
      AND p.status IN ('published', 'revised')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_payroll_editable_by_admin(p_payroll_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payrolls p
    WHERE p.id = p_payroll_id
      AND p.status IN ('draft', 'reviewed')
  );
$$;

CREATE OR REPLACE FUNCTION public.can_employee_view_payroll_item(p_payroll_detail_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payroll_details pd
    INNER JOIN public.payrolls p ON p.id = pd.payroll_id
    WHERE pd.id = p_payroll_detail_id
      AND pd.employee_id = public.get_my_employee_id()
      AND p.status IN ('published', 'revised')
  );
$$;

GRANT EXECUTE ON FUNCTION public.can_employee_view_payroll(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_payroll_published_or_revised(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_payroll_editable_by_admin(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_employee_view_payroll_item(UUID) TO authenticated, service_role;

-- Perbarui policy SELECT/UPDATE pada payrolls, payroll_details, dan payroll_items
DROP POLICY IF EXISTS payrolls_select_policy ON public.payrolls;
CREATE POLICY payrolls_select_policy ON public.payrolls
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR (
      status IN ('published', 'revised')
      AND public.can_employee_view_payroll(id)
    )
  );

DROP POLICY IF EXISTS payroll_details_select_policy ON public.payroll_details;
CREATE POLICY payroll_details_select_policy ON public.payroll_details
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR (
      employee_id = public.get_my_employee_id()
      AND public.is_payroll_published_or_revised(payroll_id)
    )
  );

DROP POLICY IF EXISTS payroll_details_update_policy ON public.payroll_details;
CREATE POLICY payroll_details_update_policy ON public.payroll_details
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR (
      public.get_my_role() = 'admin'
      AND public.is_payroll_editable_by_admin(payroll_id)
    )
  )
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS payroll_items_select_policy ON public.payroll_items;
CREATE POLICY payroll_items_select_policy ON public.payroll_items
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super_admin()
    OR public.can_employee_view_payroll_item(payroll_detail_id)
  );

