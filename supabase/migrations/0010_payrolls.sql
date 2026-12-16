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
