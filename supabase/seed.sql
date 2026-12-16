-- seed.sql (KHUSUS DEVELOPMENT)
-- PENTING: Jangan pernah menaruh password asli, token, atau secret di file ini.
--
-- Cara membuat akun Super Admin pertama secara aman:
-- 1. Buat user melalui Supabase Dashboard -> Authentication -> Users -> Add user
--    (atau via script server-side menggunakan SUPABASE_SERVICE_ROLE_KEY).
-- 2. Setelah user terbentuk di auth.users, jalankan query berikut di SQL Editor
--    dengan mengganti <SUPER_ADMIN_EMAIL> ke email akun yang baru dibuat:
--
--    UPDATE public.profiles
--    SET role = 'super_admin', is_active = TRUE
--    WHERE email = '<SUPER_ADMIN_EMAIL>';
--
-- 3. (Opsional) Tambahkan data karyawan contoh untuk pengujian lokal di bawah ini:

INSERT INTO public.employees (
  employee_code,
  full_name,
  phone,
  address,
  position,
  join_date,
  employment_status
)
VALUES
  ('CF-001', 'Budi Santoso', '081200000001', 'Jl. Contoh Produksi No. 1', 'Kepala Produksi', '2025-01-10', 'active'),
  ('CF-002', 'Siti Aminah', '081200000002', 'Jl. Contoh Penjualan No. 2', 'Kasir & Penjualan', '2025-02-15', 'active'),
  ('CF-003', 'Andi Pratama', '081200000003', 'Jl. Contoh Pengemasan No. 3', 'Staf Pengemasan', '2025-03-01', 'active')
ON CONFLICT (employee_code) DO NOTHING;

-- Kebijakan payroll awal (placeholder yang menunggu konfirmasi final pemilik UMKM sebelum Phase 10)
INSERT INTO public.payroll_policies (policy_key, policy_name, policy_value, description)
VALUES
  (
    'incentive_eligibility',
    'Kriteria Hari Layak Insentif',
    '{"eligible_statuses": ["present"], "require_checkout": false, "confirmed_by_owner": false}'::jsonb,
    'Konfigurasi sementara; wajib dikonfirmasi pemilik UMKM sebelum Phase 10.'
  ),
  (
    'late_tolerance',
    'Toleransi Keterlambatan',
    '{"grace_minutes": 0, "confirmed_by_owner": false}'::jsonb,
    'Konfigurasi sementara; wajib dikonfirmasi pemilik UMKM sebelum Phase 10.'
  )
ON CONFLICT (policy_key) DO NOTHING;
