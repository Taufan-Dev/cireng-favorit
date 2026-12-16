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
