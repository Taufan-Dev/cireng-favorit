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
