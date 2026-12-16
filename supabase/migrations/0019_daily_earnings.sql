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
