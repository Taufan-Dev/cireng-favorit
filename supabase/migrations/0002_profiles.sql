-- 0002_profiles.sql
-- Menyimpan identitas aplikasi dan role pengguna (terhubung 1:1 dengan auth.users).

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL CHECK (length(trim(full_name)) > 0),
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NULL,
  role public.user_role NOT NULL DEFAULT 'employee',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS 'Identitas aplikasi dan role pengguna; tidak menyimpan password.';
