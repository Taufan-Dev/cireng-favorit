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
