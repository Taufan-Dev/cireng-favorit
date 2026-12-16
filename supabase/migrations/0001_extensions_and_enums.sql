-- 0001_extensions_and_enums.sql
-- Extensions dan enum types inti untuk Cireng Favorit Attendance System.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('super_admin', 'admin', 'employee');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'employment_status') THEN
    CREATE TYPE public.employment_status AS ENUM ('active', 'inactive', 'resigned');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_session_status') THEN
    CREATE TYPE public.attendance_session_status AS ENUM ('scheduled', 'open', 'closed', 'cancelled');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_status') THEN
    CREATE TYPE public.attendance_status AS ENUM ('present', 'late', 'absent', 'permission', 'sick');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_event_type') THEN
    CREATE TYPE public.attendance_event_type AS ENUM ('check_in', 'check_out');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_event_source') THEN
    CREATE TYPE public.attendance_event_source AS ENUM ('qr_scan', 'manual');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'deduction_type') THEN
    CREATE TYPE public.deduction_type AS ENUM ('late', 'absence', 'loan', 'other');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'deduction_status') THEN
    CREATE TYPE public.deduction_status AS ENUM ('pending', 'applied', 'void');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payroll_status') THEN
    CREATE TYPE public.payroll_status AS ENUM ('draft', 'reviewed', 'published', 'revised');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payroll_item_type') THEN
    CREATE TYPE public.payroll_item_type AS ENUM ('earning', 'deduction');
  END IF;
END
$$;
