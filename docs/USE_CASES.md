# USE CASES — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal:** 10 Desember 2026  

---

## 1. Ringkasan Aktor & Cakupan Use Case

| Kode Prefix | Modul | Aktor Utama |
| :--- | :--- | :--- |
| `UC-AUTH` | Autentikasi & Akun | Super Admin, Admin, Employee |
| `UC-EMP` | Manajemen Karyawan | Super Admin, Admin |
| `UC-SAL` | Pengaturan Gaji & Insentif | Super Admin |
| `UC-DED` | Manajemen Potongan | Super Admin, Admin (sesuai kewenangan) |
| `UC-SES` | Sesi Absensi & Dynamic QR | Super Admin, Admin |
| `UC-ATT` | Scan Absensi, Rekap & Koreksi | Employee, Admin, Super Admin |
| `UC-PAY` | Penggajian (Payroll) | Super Admin, Admin |
| `UC-RPT` | Laporan PDF & Audit Log | Super Admin, Admin, Employee |

---

## 2. Daftar Use Case Lengkap

### A. Autentikasi & Manajemen Akun (`UC-AUTH`)

- **UC-AUTH-01: Login ke Sistem**
  - **Aktor:** Super Admin, Admin, Employee
  - **Alur Utama:** Pengguna memasukkan email dan password pada halaman `/login` → Server memverifikasi melalui Supabase Auth → Sistem memeriksa status `profiles.is_active` dan `profiles.role` → Mengarahkan pengguna ke dashboard sesuai role (`/super-admin`, `/admin`, atau `/employee`).
  - **Kondisi Alternatif:** Kredensial salah atau akun nonaktif (`is_active = false`) → Tampilkan pesan error berbahasa Indonesia dan tolak akses.

- **UC-AUTH-02: Logout & Penanganan Session Expired**
  - **Aktor:** Semua Pengguna
  - **Alur Utama:** Pengguna menekan tombol Logout atau token sesi kedaluwarsa → Sesi cookie dibersihkan → Pengguna diarahkan ke `/login`.

- **UC-AUTH-03: Kelola Akun Pengguna & Role**
  - **Aktor:** Super Admin
  - **Alur Utama:** Super Admin membuka menu Users → Membuat akun baru / mengubah role (`super_admin`, `admin`, `employee`) / menonaktifkan akun / menghubungkan akun dengan data karyawan → Sistem memvalidasi di server, memperbarui `auth.users` & `profiles`, serta mencatat `audit_logs`.

---

### B. Manajemen Karyawan (`UC-EMP`)

- **UC-EMP-01: Melihat Daftar & Detail Karyawan**
  - **Aktor:** Super Admin, Admin
  - **Alur Utama:** Membuka menu Karyawan → Menggunakan pencarian, filter status (`active`, `inactive`, `resigned`), dan pagination → Membuka detail karyawan untuk melihat profil kerja dan histori terkait.

- **UC-EMP-02: Tambah & Ubah Data Karyawan**
  - **Aktor:** Super Admin, Admin (sesuai kewenangan)
  - **Alur Utama:** Mengisi form karyawan (`employee_code`, `full_name`, `phone`, `address`, `position`, `join_date`, `employment_status`) → Server memvalidasi keunikan `employee_code` → Data disimpan ke tabel `employees` dan dicatat ke `audit_logs`.

- **UC-EMP-03: Nonaktifkan Karyawan & Hubungkan Akun**
  - **Aktor:** Super Admin, Admin (nonaktifkan sesuai kewenangan; linking akun diutamakan Super Admin)
  - **Alur Utama:** Mengubah `employment_status` menjadi `inactive`/`resigned` (data histori tetap terjaga) atau menghubungkan `employees.profile_id` dengan akun pengguna yang belum terhubung.

---

### C. Pengaturan Gaji & Insentif (`UC-SAL`)

- **UC-SAL-01: Mengatur Gaji Pokok, Insentif Harian & Denda Keterlambatan**
  - **Aktor:** Super Admin
  - **Alur Utama:** Super Admin memilih mode pengaturan (massal atau individual) → Mengisi `base_salary`, `daily_incentive`, `late_penalty_per_minute`, `effective_from`, `effective_until` (opsional), dan `notes` → Server memastikan nominal ≥ 0 dan tanggal efektif tidak bertabrakan dengan pengaturan aktif lainnya → Sistem menutup periode efektif sebelumnya bila diperlukan dan menyisipkan baris histori baru ke `salary_settings` + mencatat `audit_logs`.
  - **Aturan Kritis:** Pengaturan baru tidak mengubah payroll yang sudah `published`.

- **UC-SAL-02: Melihat Histori Perubahan Gaji & Insentif**
  - **Aktor:** Super Admin
  - **Alur Utama:** Super Admin membuka detail karyawan atau halaman Pengaturan Gaji → Melihat seluruh riwayat nominal dan tanggal efektifnya secara kronologis.

---

### D. Manajemen Potongan (`UC-DED`)

- **UC-DED-01: Mencatat Potongan Karyawan**
  - **Aktor:** Super Admin, Admin (jika diberi kewenangan)
  - **Alur Utama:** Memilih karyawan, kategori (`late`, `absence`, `loan`, `other`), `title`, `description` (wajib terisi jelas), `amount > 0`, `deduction_date`, dan periode payroll target (opsional) → Server menyimpan ke `deduction_entries` berstatus `pending` + mencatat `created_by` dan `audit_logs`.

- **UC-DED-02: Mengoreksi atau Membatalkan (`void`) Potongan**
  - **Aktor:** Super Admin, Admin (sesuai kewenangan)
  - **Prekondisi:** Status potongan masih `pending` (belum masuk payroll `published`).
  - **Alur Utama:** Mengubah nominal/keterangan atau menandai `void` dengan alasan → Tercatat di `audit_logs`. Jika sudah `applied` pada payroll `published`, edit langsung ditolak oleh server & RLS.

---

### E. Sesi Absensi & Dynamic QR Code (`UC-SES`)

- **UC-SES-01: Membuat & Mengelola Sesi Absensi**
  - **Aktor:** Super Admin, Admin
  - **Alur Utama:** Membuat sesi (`session_name`, `work_date`, `start_time`, `end_time`, `check_in_deadline`) dengan status awal `scheduled` → Membuka sesi (`open`), menutup sesi (`closed`), atau membatalkan sesi (`cancelled`) → Semua transisi divalidasi server (`end_time >= start_time`) dan dicatat ke `audit_logs`.

- **UC-SES-02: Menampilkan Dynamic QR Code**
  - **Aktor:** Super Admin, Admin
  - **Prekondisi:** Sesi berstatus `open`.
  - **Alur Utama:** Halaman QR Display meminta token QR terbaru ke server setiap 5 detik → Server membentuk `SESSION_ID|TIME_STEP|HMAC_SIGNATURE`, melakukan Base45 encoding, lalu mengirim string token ke frontend → Frontend merender gambar QR Code beserta indikator hitung mundur 5 detik.

---

### F. Absensi, Scanner, Rekap & Koreksi (`UC-ATT`)

- **UC-ATT-01: Scan QR untuk Check-in**
  - **Aktor:** Employee
  - **Alur Utama:** Employee membuka halaman QR Scanner → Memberi izin akses kamera → Memindai QR di lokasi → Client mengirim token QR ke server → Server melakukan:
    1. Verifikasi sesi login & identitas employee dari Supabase Auth (mengabaikan `employee_id` dari body request).
    2. Decode Base45 & verifikasi `HMAC-SHA256`.
    3. Validasi `TIME_STEP` terhadap waktu server saat ini (dengan toleransi terbatas).
    4. Validasi status sesi `open` dan status karyawan `active`.
    5. Cek apakah sudah ada record check-in pada sesi tersebut (anti-duplikasi) serta cek anti-replay.
    6. Hitung `late_minutes` berdasarkan waktu server vs `check_in_deadline`; tentukan status `present` atau `late`.
    7. Simpan atomik ke `attendance_records` dan `attendance_events` (`check_in`, `qr_scan`).

- **UC-ATT-02: Scan QR untuk Check-out**
  - **Aktor:** Employee
  - **Prekondisi:** Employee sudah melakukan `check_in` pada sesi `open` yang sama dan belum `check_out`.
  - **Alur Utama:** Memindai QR aktif → Server memverifikasi token & status → Memperbarui `check_out_at` pada `attendance_records` dan menambahkan `attendance_events` (`check_out`, `qr_scan`).

- **UC-ATT-03: Melihat Riwayat & Rekap Absensi**
  - **Aktor:** Super Admin, Admin (semua karyawan), Employee (khusus pribadi)
  - **Alur Utama:** Memilih tampilan rekap harian/mingguan/bulanan dengan filter tanggal, status, atau karyawan → Menampilkan tabel/card ringkasan kehadiran dan detail event.

- **UC-ATT-04: Melakukan Koreksi Absensi**
  - **Aktor:** Super Admin, Admin
  - **Alur Utama:** Memilih record absensi (atau membuat record manual untuk status `permission`/`sick`/`absent`) → Mengubah status / waktu check-in / check-out dan **wajib mengisi `reason`** → Server menjalankan transaksi pembaruan `attendance_records`, menyimpan riwayat sebelum-sesudah di `attendance_adjustments`, mencatat event `manual` bila relevan, dan mencatat `audit_logs`.

---

### G. Penggajian / Payroll (`UC-PAY`)

- **UC-PAY-01: Membuat Draft & Menghitung Payroll Otomatis**
  - **Aktor:** Super Admin, Admin
  - **Alur Utama:** Menentukan `period_start` & `period_end` → Server memvalidasi tidak ada duplikasi periode → Mengambil seluruh karyawan aktif pada periode tersebut, mengagregasi `attendance_records`, mengambil snapshot `salary_settings` efektif, menghimpun `deduction_entries` berstatus `pending`, menghitung `total_base_salary`, `total_incentive`, `total_deductions`, dan `net_salary` → Menyimpan `payrolls` (`draft`), `payroll_details`, dan `payroll_items`.

- **UC-PAY-02: Review & Publish Payroll**
  - **Aktor:** Super Admin, Admin (review; publish sesuai kewenangan atau Super Admin)
  - **Alur Utama:** Memeriksa rincian perhitungan tiap karyawan → Menandai `reviewed` → Melakukan aksi `publish` → Server mengunci `calculation_snapshot`, mengubah status `deduction_entries` terkait dari `pending` ke `applied`, mengisi `published_by` & `published_at`, dan mencatat `audit_logs`.
  - **Dampak:** Slip gaji kini dapat diakses oleh masing-masing Employee.

- **UC-PAY-03: Revisi Payroll**
  - **Aktor:** Super Admin
  - **Alur Utama:** Jika ada kesalahan pada payroll `published`, Super Admin memulai prosedur revisi resmi sesuai kebijakan bisnis yang telah dikonfirmasi, menyimpan jejak revisi (`payroll_revisions` / status `revised`) dan `audit_logs` tanpa menimpa histori secara diam-diam.

---

### H. Laporan PDF & Audit Log (`UC-RPT`)

- **UC-RPT-01: Mengunduh Slip Gaji PDF**
  - **Aktor:** Employee (milik sendiri & berstatus `published`), Super Admin, Admin
  - **Alur Utama:** Memilih periode payroll → Server memverifikasi kepemilikan data & status `published` → Menghasilkan dokumen PDF slip gaji yang memuat komponen penghasilan (gaji pokok, insentif) dan seluruh rincian potongan beserta keterangannya.

- **UC-RPT-02: Mengunduh Rekap Absensi, Laporan Keterlambatan & Laporan Payroll PDF**
  - **Aktor:** Super Admin, Admin (semua laporan); Employee (rekap absensi pribadi saja)
  - **Alur Utama:** Memilih jenis laporan dan filter periode → Server memvalidasi otorisasi role → Menghasilkan file PDF berformat rapi.

- **UC-RPT-03: Memantau Audit Log**
  - **Aktor:** Super Admin (dan Admin read-only jika diizinkan kebijakan)
  - **Alur Utama:** Membuka halaman Audit Logs → Memfilter berdasarkan aktor, jenis aksi, entitas, atau tanggal → Memeriksa detail perubahan (`old_values` vs `new_values`).
