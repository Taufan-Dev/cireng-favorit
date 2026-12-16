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
