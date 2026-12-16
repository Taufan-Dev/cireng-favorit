# SECURITY CHECKLIST — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal Audit:** 16 Desember 2026  

---

## Checklist Keamanan Aplikasi & Database

| Area | Kontrol yang Diterapkan | Status | Bukti Implementasi |
| :--- | :--- | :--- | :--- |
| **Autentikasi SSR** | Supabase Auth dengan cookie SSR (`@supabase/ssr`) dan verifikasi server `getUser()` | **Terpenuhi** | [session.ts](../src/lib/auth/session.ts), [proxy.ts](../src/proxy.ts) |
| **Proteksi Rute & RBAC** | `requireRole()` pada seluruh layout role + `authorizeApiRole()` di setiap Server Action & Route Handler | **Terpenuhi** | [guards.ts](../src/lib/auth/guards.ts) |
| **Isolasi Database (RLS)** | RLS aktif di seluruh 17 tabel (`0017_rls_policies.sql` & `0019_daily_earnings.sql`) | **Terpenuhi** | [0017_rls_policies.sql](../supabase/migrations/0017_rls_policies.sql) |
| **Anti-Privilege Escalation** | Trigger `trg_guard_profile_escalation` memblokir perubahan `role` & `is_active` oleh non-Super Admin | **Terpenuhi** | [0017_rls_policies.sql](../supabase/migrations/0017_rls_policies.sql) |
| **Pemisahan Secret** | `SUPABASE_SERVICE_ROLE_KEY` & `QR_HMAC_SECRET` hanya diakses di server; audit grep di `src/` menunjukkan 0 referensi di file `"use client"` | **Terpenuhi** | [env.ts](../src/lib/supabase/env.ts), [token.ts](../src/lib/qr/token.ts) |
| **Dynamic QR Security** | Base45 + HMAC-SHA256 (`timingSafeEqual`), refresh 5 detik (`TIME_STEP`), validasi kedaluwarsa, anti-replay (`qr_token_nonces`), anti-duplikasi | **Terpenuhi** | [token.ts](../src/lib/qr/token.ts), [validation.ts](../src/lib/qr/validation.ts) |
| **Anti-Spoofing `employee_id`** | Scan QR & unduh Slip Gaji PDF mengabaikan `employee_id` input client untuk Employee; identitas diambil dari `auth.uid()` | **Terpenuhi** | [api/attendance/scan/route.ts](../src/app/api/attendance/scan/route.ts), [payslip route](../src/app/api/reports/payslip/[payrollId]/route.ts) |
| **Rate Limiting** | Pembatasan frekuensi request pada `/api/qr/token`, `/api/qr/validate`, dan `/api/attendance/scan` | **Terpenuhi** | [rate-limit.ts](../src/lib/security/rate-limit.ts) |
| **Presisi Keuangan** | Seluruh nominal uang di PostgreSQL memakai `NUMERIC(15,2)` (0 kolom `FLOAT`/`REAL`); kalkulasi server memakai integer sen | **Terpenuhi** | `supabase/migrations/*.sql`, [calculator.ts](../src/lib/payroll/calculator.ts) |
| **Immutable Audit & Events** | Trigger `trg_attendance_events_immutable` & `trg_audit_logs_immutable` memblokir `UPDATE`/`DELETE` | **Terpenuhi** | [0015_constraints_and_triggers.sql](../supabase/migrations/0015_constraints_and_triggers.sql) |
| **Akses PDF Terbatas** | Employee hanya bisa mengunduh slip gaji `published`/`revised` dan rekap absensi miliknya sendiri | **Terpenuhi** | `src/app/api/reports/**` |

---

## Catatan Operasional Keamanan
1. Pastikan file `.env` / `.env.local` **tidak pernah** di-commit ke Git (sudah tercantum di `.gitignore`).
2. Pastikan `QR_HMAC_SECRET` di production Vercel menggunakan string acak minimal 32 karakter dan berbeda dari nilai development lokal.
3. Akses kamera QR Scanner di jaringan non-localhost wajib berjalan di atas **HTTPS** (otomatis tersedia di Vercel).
