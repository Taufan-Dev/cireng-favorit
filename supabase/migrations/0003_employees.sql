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
