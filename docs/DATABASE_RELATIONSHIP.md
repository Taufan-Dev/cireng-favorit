# DATABASE RELATIONSHIP & ERD — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal:** 10 Desember 2026  

---

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 (id)"
    PROFILES ||--o| EMPLOYEES : "1:0..1 (profile_id)"
    PROFILES ||--o{ AUDIT_LOGS : "1:N (user_id)"

    EMPLOYEES ||--o{ SALARY_SETTINGS : "1:N (employee_id)"
    EMPLOYEES ||--o{ EMPLOYEE_SCHEDULES : "1:N (employee_id)"
    EMPLOYEES ||--o{ ATTENDANCE_RECORDS : "1:N (employee_id)"
    EMPLOYEES ||--o{ DEDUCTION_ENTRIES : "1:N (employee_id)"
    EMPLOYEES ||--o{ PAYROLL_DETAILS : "1:N (employee_id)"

    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_RECORDS : "1:N (session_id)"
    ATTENDANCE_RECORDS ||--o{ ATTENDANCE_EVENTS : "1:N (attendance_record_id)"
    ATTENDANCE_RECORDS ||--o{ ATTENDANCE_ADJUSTMENTS : "1:N (attendance_record_id)"

    PAYROLLS ||--o{ PAYROLL_DETAILS : "1:N (payroll_id)"
    PAYROLLS ||--o{ PAYROLL_REVISIONS : "1:N (payroll_id)"
    PAYROLL_DETAILS ||--o{ PAYROLL_ITEMS : "1:N (payroll_detail_id)"
    DEDUCTION_ENTRIES ||--o| PAYROLL_ITEMS : "1:0..1 (deduction_entry_id)"

    PROFILES {
        uuid id PK "FK -> auth.users.id"
        varchar full_name
        varchar email
        varchar phone
        user_role role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    EMPLOYEES {
        uuid id PK
        uuid profile_id UK "FK -> profiles.id (nullable)"
        varchar employee_code UK
        varchar full_name
        varchar phone
        text address
        varchar position
        date join_date
        employment_status employment_status
        timestamptz created_at
        timestamptz updated_at
    }

    SALARY_SETTINGS {
        uuid id PK
        uuid employee_id FK
        numeric base_salary
        numeric daily_incentive
        numeric late_penalty_per_minute
        date effective_from
        date effective_until
        text notes
        uuid created_by FK
        timestamptz created_at
    }

    EMPLOYEE_SCHEDULES {
        uuid id PK
        uuid employee_id FK
        smallint day_of_week
        time shift_start
        time shift_end
        integer grace_minutes
        boolean is_active
    }

    ATTENDANCE_SESSIONS {
        uuid id PK
        varchar session_name
        date work_date
        timestamptz start_time
        timestamptz end_time
        timestamptz check_in_deadline
        attendance_session_status status
        uuid created_by FK
        timestamptz opened_at
        timestamptz closed_at
    }

    ATTENDANCE_RECORDS {
        uuid id PK
        uuid employee_id FK
        uuid session_id FK
        attendance_status status
        timestamptz check_in_at
        timestamptz check_out_at
        integer late_minutes
        text notes
    }

    ATTENDANCE_EVENTS {
        uuid id PK
        uuid attendance_record_id FK
        attendance_event_type event_type
        timestamptz event_time
        attendance_event_source source
        bigint token_time_step
        uuid created_by FK
    }

    ATTENDANCE_ADJUSTMENTS {
        uuid id PK
        uuid attendance_record_id FK
        varchar previous_status
        varchar new_status
        timestamptz previous_check_in
        timestamptz new_check_in
        timestamptz previous_check_out
        timestamptz new_check_out
        text reason
        uuid adjusted_by FK
    }

    DEDUCTION_ENTRIES {
        uuid id PK
        uuid employee_id FK
        deduction_type deduction_type
        varchar title
        text description
        numeric amount
        date deduction_date
        date payroll_period_start
        date payroll_period_end
        deduction_status status
        uuid created_by FK
    }

    PAYROLLS {
        uuid id PK
        date period_start
        date period_end
        payroll_status status
        integer total_employees
        numeric total_base_salary
        numeric total_incentive
        numeric total_deductions
        numeric grand_total
        uuid created_by FK
        uuid reviewed_by FK
        uuid published_by FK
        timestamptz published_at
    }

    PAYROLL_DETAILS {
        uuid id PK
        uuid payroll_id FK
        uuid employee_id FK
        numeric base_salary_snapshot
        numeric daily_incentive_snapshot
        integer eligible_days
        integer total_late_minutes
        numeric total_base_salary
        numeric total_incentive
        numeric total_deductions
        numeric net_salary
        jsonb calculation_snapshot
    }

    PAYROLL_ITEMS {
        uuid id PK
        uuid payroll_detail_id FK
        uuid deduction_entry_id FK
        payroll_item_type item_type
        varchar category
        varchar title
        text description
        numeric quantity
        numeric unit_amount
        numeric amount
    }

    PAYROLL_REVISIONS {
        uuid id PK
        uuid payroll_id FK
        integer revision_number
        text reason
        jsonb previous_snapshot
        uuid revised_by FK
        timestamptz created_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb old_values
        jsonb new_values
        text description
        inet ip_address
        timestamptz created_at
    }
```

---

## 2. Dokumentasi Lengkap Foreign Key & Referential Integrity

| Tabel Asal | Kolom FK | Mereferensikan | Kardinalitas | Perilaku `ON DELETE` | Keterangan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `profiles` | `id` | `auth.users(id)` | 1 : 1 | `CASCADE` | Sinkron dengan akun Supabase Auth |
| `employees` | `profile_id` | `profiles(id)` | 0..1 : 1 | `SET NULL` | Karyawan boleh belum punya akun login; unik saat tidak null |
| `salary_settings` | `employee_id` | `employees(id)` | N : 1 | `RESTRICT` | Menjaga histori gaji karyawan tetap utuh |
| `salary_settings` | `created_by` | `profiles(id)` | N : 1 | `RESTRICT` | Mencatat Super Admin pembuat pengaturan |
| `employee_schedules` | `employee_id` | `employees(id)` | N : 1 | `CASCADE` | Jadwal kerja spesifik karyawan |
| `attendance_sessions` | `created_by` | `profiles(id)` | N : 1 | `RESTRICT` | Admin/Super Admin pembuat sesi |
| `attendance_records` | `employee_id` | `employees(id)` | N : 1 | `RESTRICT` | Unik bersama `session_id` |
| `attendance_records` | `session_id` | `attendance_sessions(id)` | N : 1 | `RESTRICT` | Sesi kerja terkait |
| `attendance_events` | `attendance_record_id` | `attendance_records(id)` | N : 1 | `RESTRICT` | Log event check-in / check-out (immutable) |
| `attendance_events` | `created_by` | `profiles(id)` | N : 1 | `RESTRICT` | Pelaku scan / operator manual |
| `attendance_adjustments` | `attendance_record_id` | `attendance_records(id)` | N : 1 | `RESTRICT` | Histori koreksi absensi |
| `attendance_adjustments` | `adjusted_by` | `profiles(id)` | N : 1 | `RESTRICT` | Admin/Super Admin pengoreksi |
| `deduction_entries` | `employee_id` | `employees(id)` | N : 1 | `RESTRICT` | Pemilik potongan |
| `deduction_entries` | `created_by` | `profiles(id)` | N : 1 | `RESTRICT` | Pencatat potongan |
| `payrolls` | `created_by` | `profiles(id)` | N : 1 | `RESTRICT` | Pembuat draft payroll |
| `payrolls` | `reviewed_by` | `profiles(id)` | N : 1 | `RESTRICT` | Pereview payroll |
| `payrolls` | `published_by` | `profiles(id)` | N : 1 | `RESTRICT` | Penerbit payroll |
| `payroll_details` | `payroll_id` | `payrolls(id)` | N : 1 | `CASCADE` | Dihapus hanya jika draft dihapus sebelum publish |
| `payroll_details` | `employee_id` | `employees(id)` | N : 1 | `RESTRICT` | Unik bersama `payroll_id` |
| `payroll_items` | `payroll_detail_id` | `payroll_details(id)` | N : 1 | `CASCADE` | Detail komponen slip gaji |
| `payroll_items` | `deduction_entry_id` | `deduction_entries(id)` | 0..1 : 1 | `RESTRICT` | Mencegah potongan diterapkan dua kali |
| `payroll_revisions` | `payroll_id` | `payrolls(id)` | N : 1 | `RESTRICT` | Jejak revisi resmi pasca-publish |
| `payroll_revisions` | `revised_by` | `profiles(id)` | N : 1 | `RESTRICT` | Super Admin pembuat revisi |
| `audit_logs` | `user_id` | `profiles(id)` | N : 1 | `SET NULL` | Audit tetap tersimpan meski user dinonaktifkan/dihapus |

---

## 3. Tabel Pendukung Tambahan (Tanpa Relasi Kompleks / Non-Transactional)

- **`payroll_policies`**: Menyimpan konfigurasi global kebijakan payroll (toleransi terlambat, aturan *eligible days* insentif, perlakuan izin/sakit/alpa, batas cicilan kasbon) dengan `updated_by REFERENCES profiles(id)`.
- **`qr_token_nonces`**: Menyimpan `(employee_id, session_id, event_type, token_time_step, consumed_at)` dengan `UNIQUE(employee_id, session_id, event_type, token_time_step)` untuk memblokir *replay attack* dalam satu `TIME_STEP` 5 detik.
