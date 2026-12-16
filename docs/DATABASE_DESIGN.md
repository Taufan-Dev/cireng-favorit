# DATABASE DESIGN — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal:** 10 Desember 2026  
**Target DBMS:** Supabase PostgreSQL  

---

## 1. Prinsip Desain Database

1. **Primary Key:** Seluruh tabel menggunakan `UUID` (`gen_random_uuid()`, kecuali `profiles.id` yang mereferensikan `auth.users(id)`).
2. **Tipe Data Ketat:**
   - Nominal uang: `NUMERIC(15,2)` — **dilarang** memakai `FLOAT` atau `REAL`.
   - Tanggal kalender: `DATE`.
   - Waktu/timestamp: `TIMESTAMPTZ`.
   - Snapshot & audit diff: `JSONB`.
3. **Konsistensi & Integritas:** Foreign key eksplisit, CHECK constraints, UNIQUE constraints, exclusion constraint (`btree_gist`) untuk mencegah rentang tanggal efektif gaji bertabrakan, serta operasi multi-tabel melalui fungsi/RPC transaksional PostgreSQL.
4. **Keamanan:** Row Level Security (RLS) aktif pada **seluruh** tabel operasional.

---

## 2. Daftar Enum PostgreSQL

| Nama Enum | Nilai |
| :--- | :--- |
| `user_role` | `'super_admin'`, `'admin'`, `'employee'` |
| `employment_status` | `'active'`, `'inactive'`, `'resigned'` |
| `attendance_session_status` | `'scheduled'`, `'open'`, `'closed'`, `'cancelled'` |
| `attendance_status` | `'present'`, `'late'`, `'absent'`, `'permission'`, `'sick'` |
| `attendance_event_type` | `'check_in'`, `'check_out'` |
| `attendance_event_source` | `'qr_scan'`, `'manual'` |
| `deduction_type` | `'late'`, `'absence'`, `'loan'`, `'other'` |
| `deduction_status` | `'pending'`, `'applied'`, `'void'` |
| `payroll_status` | `'draft'`, `'reviewed'`, `'published'`, `'revised'` |
| `payroll_item_type` | `'earning'`, `'deduction'` |

---

## 3. Spesifikasi Tabel Inti (Bagian 7.1 – 7.12 PRD)

### 3.1 `profiles`
Menyimpan identitas pengguna dan role aplikasi (tanpa menyimpan password).
- `id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- `full_name VARCHAR(150) NOT NULL`
- `email VARCHAR(255) NOT NULL`
- `phone VARCHAR(20) NULL`
- `role user_role NOT NULL DEFAULT 'employee'`
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

### 3.2 `employees`
Menyimpan data induk karyawan. Karyawan dengan histori tidak boleh dihapus keras (*hard delete*); gunakan status `inactive` / `resigned`.
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `profile_id UUID UNIQUE NULL REFERENCES profiles(id) ON DELETE SET NULL`
- `employee_code VARCHAR(30) UNIQUE NOT NULL`
- `full_name VARCHAR(150) NOT NULL`
- `phone VARCHAR(20) NULL`
- `address TEXT NULL`
- `position VARCHAR(100) NOT NULL`
- `join_date DATE NOT NULL`
- `employment_status employment_status NOT NULL DEFAULT 'active'`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

### 3.3 `salary_settings`
Menyimpan histori pengaturan gaji pokok, insentif harian, dan denda keterlambatan per menit secara *effective-dated* (append-only histori, tidak menimpa baris lama).
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT`
- `base_salary NUMERIC(15,2) NOT NULL CHECK (base_salary >= 0)`
- `daily_incentive NUMERIC(15,2) NOT NULL CHECK (daily_incentive >= 0)`
- `late_penalty_per_minute NUMERIC(15,2) NOT NULL CHECK (late_penalty_per_minute >= 0)`
- `effective_from DATE NOT NULL`
- `effective_until DATE NULL`
- `notes TEXT NULL`
- `created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Constraint Tambahan:**
  - `CHECK (effective_until IS NULL OR effective_until >= effective_from)`
  - Exclusion constraint dengan `btree_gist`: `EXCLUDE USING gist (employee_id WITH =, daterange(effective_from, COALESCE(effective_until, 'infinity'::date), '[]') WITH &&)` untuk mencegah tanggal efektif saling tumpang tindih pada karyawan yang sama.

### 3.4 `attendance_sessions`
Menyimpan jadwal dan status sesi absensi harian/shift.
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `session_name VARCHAR(150) NOT NULL`
- `work_date DATE NOT NULL`
- `start_time TIMESTAMPTZ NOT NULL`
- `end_time TIMESTAMPTZ NOT NULL`
- `check_in_deadline TIMESTAMPTZ NOT NULL`
- `status attendance_session_status NOT NULL DEFAULT 'scheduled'`
- `created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT`
- `opened_at TIMESTAMPTZ NULL`
- `closed_at TIMESTAMPTZ NULL`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Constraint Tambahan:**
  - `CHECK (end_time >= start_time)`
  - `CHECK (check_in_deadline >= start_time AND check_in_deadline <= end_time)`

### 3.5 `attendance_records`
Rekap kehadiran satu karyawan pada satu sesi.
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT`
- `session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE RESTRICT`
- `status attendance_status NOT NULL`
- `check_in_at TIMESTAMPTZ NULL`
- `check_out_at TIMESTAMPTZ NULL`
- `late_minutes INTEGER NOT NULL DEFAULT 0 CHECK (late_minutes >= 0)`
- `notes TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Constraint Tambahan:**
  - `UNIQUE (employee_id, session_id)`
  - `CHECK (check_out_at IS NULL OR (check_in_at IS NOT NULL AND check_out_at >= check_in_at))`

### 3.6 `attendance_events`
Log peristiwa check-in dan check-out yang tidak boleh dihapus.
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `attendance_record_id UUID NOT NULL REFERENCES attendance_records(id) ON DELETE RESTRICT`
- `event_type attendance_event_type NOT NULL`
- `event_time TIMESTAMPTZ NOT NULL`
- `source attendance_event_source NOT NULL`
- `token_time_step BIGINT NULL`
- `created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

### 3.7 `attendance_adjustments`
Histori koreksi absensi oleh Admin/Super Admin.
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `attendance_record_id UUID NOT NULL REFERENCES attendance_records(id) ON DELETE RESTRICT`
- `previous_status VARCHAR(30) NOT NULL`
- `new_status VARCHAR(30) NOT NULL`
- `previous_check_in TIMESTAMPTZ NULL`
- `new_check_in TIMESTAMPTZ NULL`
- `previous_check_out TIMESTAMPTZ NULL`
- `new_check_out TIMESTAMPTZ NULL`
- `reason TEXT NOT NULL CHECK (length(trim(reason)) > 0)`
- `adjusted_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

### 3.8 `deduction_entries`
Catatan potongan gaji (keterlambatan, ketidakhadiran, kasbon, lainnya).
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT`
- `deduction_type deduction_type NOT NULL`
- `title VARCHAR(150) NOT NULL CHECK (length(trim(title)) > 0)`
- `description TEXT NOT NULL CHECK (length(trim(description)) > 0)`
- `amount NUMERIC(15,2) NOT NULL CHECK (amount > 0)`
- `deduction_date DATE NOT NULL`
- `payroll_period_start DATE NULL`
- `payroll_period_end DATE NULL`
- `status deduction_status NOT NULL DEFAULT 'pending'`
- `created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Constraint Tambahan:**
  - `CHECK (payroll_period_end IS NULL OR payroll_period_start IS NULL OR payroll_period_end >= payroll_period_start)`

### 3.9 `payrolls`
Header periode penggajian.
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `period_start DATE NOT NULL`
- `period_end DATE NOT NULL`
- `status payroll_status NOT NULL DEFAULT 'draft'`
- `total_employees INTEGER NOT NULL DEFAULT 0 CHECK (total_employees >= 0)`
- `total_base_salary NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_base_salary >= 0)`
- `total_incentive NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_incentive >= 0)`
- `total_deductions NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_deductions >= 0)`
- `grand_total NUMERIC(15,2) NOT NULL DEFAULT 0`
- `created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT`
- `reviewed_by UUID NULL REFERENCES profiles(id) ON DELETE RESTRICT`
- `published_by UUID NULL REFERENCES profiles(id) ON DELETE RESTRICT`
- `published_at TIMESTAMPTZ NULL`
- `notes TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Constraint Tambahan:**
  - `CHECK (period_end >= period_start)`
  - Unique partial index pada `(period_start, period_end)` untuk status selain `'revised'` (atau menggunakan `revision_number` jika mengizinkan revisi periode) guna mencegah payroll duplikat.

### 3.10 `payroll_details`
Rincian ringkasan gaji per karyawan dalam suatu periode payroll beserta snapshot.
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `payroll_id UUID NOT NULL REFERENCES payrolls(id) ON DELETE CASCADE`
- `employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT`
- `base_salary_snapshot NUMERIC(15,2) NOT NULL CHECK (base_salary_snapshot >= 0)`
- `daily_incentive_snapshot NUMERIC(15,2) NOT NULL CHECK (daily_incentive_snapshot >= 0)`
- `eligible_days INTEGER NOT NULL DEFAULT 0 CHECK (eligible_days >= 0)`
- `total_late_minutes INTEGER NOT NULL DEFAULT 0 CHECK (total_late_minutes >= 0)`
- `total_base_salary NUMERIC(15,2) NOT NULL CHECK (total_base_salary >= 0)`
- `total_incentive NUMERIC(15,2) NOT NULL CHECK (total_incentive >= 0)`
- `total_deductions NUMERIC(15,2) NOT NULL CHECK (total_deductions >= 0)`
- `net_salary NUMERIC(15,2) NOT NULL`
- `calculation_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Constraint Tambahan:**
  - `UNIQUE (payroll_id, employee_id)`

### 3.11 `payroll_items`
Item baris earning dan deduction pada slip gaji karyawan.
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `payroll_detail_id UUID NOT NULL REFERENCES payroll_details(id) ON DELETE CASCADE`
- `deduction_entry_id UUID NULL REFERENCES deduction_entries(id) ON DELETE RESTRICT`
- `item_type payroll_item_type NOT NULL`
- `category VARCHAR(50) NOT NULL`
- `title VARCHAR(150) NOT NULL`
- `description TEXT NOT NULL`
- `quantity NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (quantity >= 0)`
- `unit_amount NUMERIC(15,2) NOT NULL CHECK (unit_amount >= 0)`
- `amount NUMERIC(15,2) NOT NULL CHECK (amount >= 0)`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Constraint Tambahan:**
  - `UNIQUE (deduction_entry_id)` (partial unique `WHERE deduction_entry_id IS NOT NULL`, atau disesuaikan dengan status revisi) untuk mencegah potongan yang sama diterapkan dua kali pada payroll aktif.

### 3.12 `audit_logs`
Jejak audit sistem (*append-only*).
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NULL REFERENCES profiles(id) ON DELETE SET NULL`
- `action VARCHAR(100) NOT NULL`
- `entity_type VARCHAR(100) NOT NULL`
- `entity_id UUID NULL`
- `old_values JSONB NULL`
- `new_values JSONB NULL`
- `description TEXT NOT NULL`
- `ip_address INET NULL`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

---

## 4. Evaluasi Tabel Tambahan (Bagian 7.13 PRD)

Berdasarkan analisis kebutuhan bisnis & keamanan PRD, seluruh 4 kandidat tabel tambahan **direkomendasikan** untuk dibuat pada waktunya:

| Tabel Tambahan | Justifikasi Kebutuhan | Fase Target |
| :--- | :--- | :--- |
| **`employee_schedules`** | PRD 6.1 melarang asumsi semua karyawan memiliki jadwal seragam. Tabel ini menyimpan jam masuk/pulang default atau per hari/shift per karyawan (dipakai saat membuat sesi atau validasi keterlambatan individual). | Phase 03 / Phase 07 |
| **`payroll_policies`** | PRD 6.2 & 6.4 mensyaratkan kebijakan *eligible days*, toleransi keterlambatan, perlakuan izin/sakit/alpa dapat dikonfigurasi (tidak hardcoded). | Phase 03 / Phase 10 |
| **`payroll_revisions`** | PRD 4.1, 5.10, & 7.13 membutuhkan pencatatan revisi resmi setelah payroll `published` agar versi lama dan alasan revisi terdokumentasi transparan. | Phase 03 / Phase 10 |
| **`qr_token_nonces`** | PRD 7.13 & 8.4 menyarankan pencegahan replay token QR: mencatat kombinasi `(employee_id, session_id, event_type, token_time_step)` atau hash token dengan TTL pendek untuk memblokir pemakaian ulang token pada `TIME_STEP` yang sama. | Phase 03 / Phase 08 |

---

## 5. Strategi Indexing (Bagian 7.16 PRD)

Index wajib yang akan dibuat pada migration:
- `profiles(role)`
- `employees(employee_code)` *(juga otomatis dari UNIQUE)*, `employees(employment_status)`, `employees(profile_id)`
- `salary_settings(employee_id, effective_from, effective_until)` + GiST index untuk exclusion constraint
- `attendance_sessions(work_date)`, `attendance_sessions(status)`
- `attendance_records(employee_id)`, `attendance_records(session_id)`, `attendance_records(status)`
- `attendance_events(attendance_record_id)`
- `attendance_adjustments(attendance_record_id)`
- `deduction_entries(employee_id)`, `deduction_entries(deduction_date)`, `deduction_entries(status)`
- `payrolls(period_start)`, `payrolls(period_end)`, `payrolls(status)`
- `payroll_details(payroll_id)`, `payroll_details(employee_id)`
- `payroll_items(payroll_detail_id)`, `payroll_items(deduction_entry_id)`
- `audit_logs(user_id)`, `audit_logs(created_at DESC)`, `audit_logs(entity_type, entity_id)`

---

## 6. Rancangan RLS Policies (Ringkasan Matriks)

Fungsi helper PostgreSQL (`SECURITY DEFINER`, `SET search_path = public`):
- `public.get_my_role() RETURNS user_role` → membaca `role` dari `profiles` milik `auth.uid()` jika `is_active = TRUE`.
- `public.get_my_employee_id() RETURNS UUID` → membaca `employees.id` dimana `profile_id = auth.uid()`.

| Tabel | Super Admin | Admin | Employee |
| :--- | :--- | :--- | :--- |
| `profiles` | `SELECT`, `INSERT`, `UPDATE` semua | `SELECT` non-super_admin & diri sendiri; `UPDATE` diri sendiri (dilarang ubah `role`) | `SELECT` diri sendiri; `UPDATE` profil dasar terbatas (dilarang ubah `role`/`is_active`) |
| `employees` | Penuh (`SELECT`, `INSERT`, `UPDATE`) | `SELECT` semua; `INSERT`/`UPDATE` sesuai kewenangan | `SELECT` record miliknya sendiri saja |
| `salary_settings` | `SELECT`, `INSERT` (histori baru) | Tidak ada akses ubah (opsional read hanya saat proses payroll sesuai kewenangan) | Tidak ada akses |
| `attendance_sessions` | Penuh | `SELECT`, `INSERT`, `UPDATE` | `SELECT` sesi aktif/terkait absensi dirinya |
| `attendance_records` | Penuh | `SELECT`, `INSERT`, `UPDATE` | `SELECT` miliknya sendiri (`employee_id = get_my_employee_id()`) |
| `attendance_events` | `SELECT`, `INSERT` | `SELECT`, `INSERT` | `SELECT` milik `attendance_records` dirinya |
| `attendance_adjustments` | `SELECT`, `INSERT` | `SELECT`, `INSERT` | Tidak ada akses (atau read alasan koreksi miliknya) |
| `deduction_entries` | `SELECT`, `INSERT`, `UPDATE` (hanya jika `status = 'pending'`) | `SELECT`, `INSERT` & `UPDATE` jika berwenang & `status = 'pending'` | `SELECT` miliknya sendiri |
| `payrolls` | Penuh | `SELECT`, `INSERT`, `UPDATE` (`draft`/`reviewed` saja) | `SELECT` jika `status IN ('published', 'revised')` melalui `payroll_details` miliknya |
| `payroll_details` | Penuh | `SELECT`, `INSERT`, `UPDATE` (selama payroll belum `published`) | `SELECT` miliknya sendiri **hanya** jika parent `payrolls.status IN ('published', 'revised')` |
| `payroll_items` | Penuh | `SELECT`, `INSERT`, `UPDATE` (selama payroll belum `published`) | `SELECT` milik `payroll_details` dirinya yang parent-nya `published`/`revised` |
| `audit_logs` | `SELECT`, `INSERT` | `INSERT` (aksi sendiri), `SELECT` ditolak/terbatas | `SELECT` & `UPDATE` & `DELETE` ditolak |

---

## 7. Urutan Database Migration (Bagian 7.18 PRD)

1. Extension (`pgcrypto`, `btree_gist`) & Custom Enums
2. `profiles` (+ trigger `updated_at` & auth user sync opsional)
3. `employees`
4. `salary_settings`
5. `attendance_sessions`
6. `attendance_records`
7. `attendance_events`
8. `attendance_adjustments`
9. `deduction_entries`
10. `payrolls`
11. `payroll_details`
12. `payroll_items`
13. `audit_logs`
14. Tabel tambahan (`employee_schedules`, `payroll_policies`, `payroll_revisions`, `qr_token_nonces`)
15. Constraints lanjutan, Indexes, Helper Functions/RPC, dan RLS Policies
16. Seed Development (`supabase/seed.sql` — tanpa password asli/secret) + panduan pembuatan akun Super Admin pertama secara aman.
