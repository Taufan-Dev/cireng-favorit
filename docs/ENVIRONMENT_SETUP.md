# ENVIRONMENT & SUPABASE SETUP GUIDE — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal:** 10 Desember 2026  

---

## 1. Menyiapkan File Environment (`.env.local`)

1. Salin template [.env.example](../.env.example) menjadi `.env.local` di root proyek:
   ```bash
   cp .env.example .env.local
   ```
   *(Di Windows PowerShell: `Copy-Item .env.example .env.local`)*
2. Buka **Supabase Dashboard → Project Settings → API** dan isi nilai berikut ke `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL` → Project URL Supabase Anda.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` → Project API key (`anon` / `public`).
   - `SUPABASE_SERVICE_ROLE_KEY` → Key `service_role` *(rahasia server, jangan pernah diberi prefix `NEXT_PUBLIC_` dan jangan dibagikan)*.
3. Buat secret acak minimal 32 karakter untuk `QR_HMAC_SECRET` (misalnya melalui generator acak lokal / PowerShell / Node `crypto.randomBytes(32).toString('hex')`).

> **Keamanan:** File `.env*` sudah masuk dalam `.gitignore` sehingga tidak ikut ter-commit ke GitHub.

---

## 2. Menjalankan Database Migrations di Supabase

Urutan file SQL di folder `supabase/migrations/` (`0001` s.d. `0017`) wajib dijalankan secara berurutan:

### Opsi A — Menggunakan Supabase CLI (Disarankan jika terpasang)
```bash
supabase login
supabase link --project-ref <PROJECT_REF_ANDA>
supabase db push
```

### Opsi B — Menggunakan Supabase Dashboard (SQL Editor)
1. Buka **Supabase Dashboard → SQL Editor → New Query**.
2. Jalankan isi file di `supabase/migrations/` satu per satu sesuai urutan nomor:
   1. `0001_extensions_and_enums.sql`
   2. `0002_profiles.sql`
   3. `0003_employees.sql`
   4. `0004_salary_settings.sql`
   5. `0005_attendance_sessions.sql`
   6. `0006_attendance_records.sql`
   7. `0007_attendance_events.sql`
   8. `0008_attendance_adjustments.sql`
   9. `0009_deduction_entries.sql`
   10. `0010_payrolls.sql`
   11. `0011_payroll_details.sql`
   12. `0012_payroll_items.sql`
   13. `0013_audit_logs.sql`
   14. `0014_additional_tables.sql`
   15. `0015_constraints_and_triggers.sql`
   16. `0016_indexes.sql`
   17. `0017_rls_policies.sql`

---

## 3. Seed Development & Pembuatan Super Admin Pertama

1. **Buat Akun Super Admin Pertama:**
   - Buka **Supabase Dashboard → Authentication → Users → Add user** → isi email & password yang kuat, centang *Auto Confirm User*.
   - Trigger `on_auth_user_created` akan otomatis membuat baris pada `public.profiles` dengan role default `employee`.
   - Jalankan query berikut di **SQL Editor** untuk mempromosikan akun tersebut menjadi `super_admin`:
     ```sql
     UPDATE public.profiles
     SET role = 'super_admin', is_active = TRUE
     WHERE email = 'email-super-admin-anda@domain.com';
     ```
2. **Jalankan Seed Development (Opsional untuk lingkungan dev):**
   - Jalankan isi [seed.sql](../supabase/seed.sql) melalui SQL Editor.
   - File seed tidak menyimpan password ataupun secret apa pun.
