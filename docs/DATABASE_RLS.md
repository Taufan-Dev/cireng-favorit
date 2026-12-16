# DATABASE ROW LEVEL SECURITY (RLS) — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal:** 10 Desember 2026  
**Sumber Implementasi:** [0017_rls_policies.sql](../supabase/migrations/0017_rls_policies.sql)

---

## 1. Prinsip Utama Keamanan Database

1. **Zero Trust terhadap Frontend:** Role atau `employee_id` dari request body client tidak pernah dipercaya sebagai sumber otorisasi.
2. **Active Account Gate:** Fungsi helper `public.get_my_role()` dan `public.get_my_employee_id()` hanya mengembalikan identitas bila `profiles.is_active = TRUE`. Akun yang dinonaktifkan otomatis ditolak di seluruh policy RLS.
3. **Anti-Privilege Escalation Trigger:** Trigger `trg_guard_profile_escalation` di tabel `profiles` memblokir upaya Admin atau Employee mengubah kolom `role` maupun `is_active` meskipun melalui panggilan REST langsung ke PostgREST.
4. **Immutable Trails:** Tabel `attendance_events` dan `audit_logs` dilindungi oleh trigger `trg_*_immutable` sehingga operasi `UPDATE` maupun `DELETE` selalu gagal di level database.

---

## 2. Fungsi Helper RLS (`SECURITY DEFINER`)

| Fungsi | Return | Kegunaan |
| :--- | :--- | :--- |
| `public.get_my_role()` | `user_role` | Mengembalikan role user terautentikasi (`auth.uid()`) jika `is_active = TRUE`. |
| `public.get_my_employee_id()` | `UUID` | Mengembalikan `employees.id` yang terhubung ke `profile_id = auth.uid()`. |
| `public.is_super_admin()` | `BOOLEAN` | `TRUE` hanya bila `get_my_role() = 'super_admin'`. |
| `public.is_admin_or_super_admin()` | `BOOLEAN` | `TRUE` bila role adalah `'super_admin'` atau `'admin'`. |

---

## 3. Matriks Kebijakan RLS per Tabel

| Tabel | Super Admin | Admin | Employee |
| :--- | :--- | :--- | :--- |
| `profiles` | `SELECT`, `INSERT`, `UPDATE` semua | `SELECT` non-`super_admin` & diri sendiri; `UPDATE` diri sendiri (dilarang ubah `role`/`is_active`) | `SELECT` & `UPDATE` profil diri sendiri (dilarang ubah `role`/`is_active`) |
| `employees` | `SELECT`, `INSERT`, `UPDATE` | `SELECT`, `INSERT`, `UPDATE` | `SELECT` baris milik sendiri (`profile_id = auth.uid()`) |
| `salary_settings` | `SELECT`, `INSERT`, `UPDATE` | `SELECT` saja (tidak boleh ubah nominal) | Tidak ada akses |
| `attendance_sessions` | `SELECT`, `INSERT`, `UPDATE` | `SELECT`, `INSERT`, `UPDATE` | `SELECT` sesi `open` atau sesi yang pernah ia ikuti |
| `attendance_records` | `SELECT`, `INSERT`, `UPDATE` | `SELECT`, `INSERT`, `UPDATE` | `SELECT`, `INSERT`, `UPDATE` milik `get_my_employee_id()` |
| `attendance_events` | `SELECT`, `INSERT` | `SELECT`, `INSERT` | `SELECT`, `INSERT` untuk record miliknya |
| `attendance_adjustments` | `SELECT`, `INSERT` | `SELECT`, `INSERT` | Tidak ada akses |
| `deduction_entries` | `SELECT`, `INSERT`, `UPDATE` (`status = 'pending'`) | `SELECT`, `INSERT`, `UPDATE` (`status = 'pending'`) | `SELECT` milik `get_my_employee_id()` |
| `payrolls` | `SELECT`, `INSERT`, `UPDATE` | `SELECT`, `INSERT`, `UPDATE` (`status IN ('draft','reviewed')`) | `SELECT` periode `published`/`revised` miliknya |
| `payroll_details` | `SELECT`, `INSERT`, `UPDATE` | `SELECT`, `INSERT`, `UPDATE` (selama payroll belum `published`) | `SELECT` milik sendiri jika parent `published`/`revised` |
| `payroll_items` | `SELECT`, `INSERT` | `SELECT`, `INSERT` | `SELECT` milik sendiri jika parent `published`/`revised` |
| `audit_logs` | `SELECT`, `INSERT` | `INSERT` aksi milik `auth.uid()` saja (tanpa `SELECT`/`UPDATE`/`DELETE`) | Tidak ada akses |
| `employee_schedules` | Penuh | Penuh | `SELECT` jadwal miliknya sendiri |
| `payroll_policies` | Penuh | `SELECT` saja | Tidak ada akses |
| `payroll_revisions` | `SELECT`, `INSERT` | `SELECT` saja | Tidak ada akses |
| `qr_token_nonces` | `SELECT`, `INSERT` | `SELECT`, `INSERT` | `SELECT`, `INSERT` milik `get_my_employee_id()` |

---

## 4. Rencana Verifikasi RLS (Setelah Eksekusi Migration di Supabase)

1. Uji dengan JWT `employee`:
   - `SELECT * FROM employees` hanya mengembalikan 1 baris milik sendiri.
   - `SELECT * FROM payroll_details` mengembalikan 0 baris untuk payroll `draft`/`reviewed`.
   - `SELECT * FROM audit_logs` ditolak / 0 baris.
   - `UPDATE profiles SET role = 'super_admin'` gagal oleh trigger `trg_guard_profile_escalation`.
2. Uji dengan JWT `admin`:
   - `INSERT INTO salary_settings` ditolak oleh RLS.
   - `UPDATE payrolls` pada baris berstatus `published` ditolak oleh RLS.
   - `DELETE FROM audit_logs` / `DELETE FROM attendance_events` gagal oleh trigger immutable.
3. Uji dengan JWT `super_admin`:
   - Seluruh operasi konfigurasi, karyawan, gaji, payroll, dan pembacaan `audit_logs` berhasil.
