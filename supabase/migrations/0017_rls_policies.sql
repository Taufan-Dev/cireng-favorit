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
