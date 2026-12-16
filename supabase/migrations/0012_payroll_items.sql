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
