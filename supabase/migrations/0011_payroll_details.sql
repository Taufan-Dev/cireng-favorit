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
