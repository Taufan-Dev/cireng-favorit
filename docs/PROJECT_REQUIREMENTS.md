# PROJECT REQUIREMENTS — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal:** 10 Desember 2026  
**Sumber Utama:** [GEMINI.md](../GEMINI.md)  
**Bahasa Utama Aplikasi:** Bahasa Indonesia (`id-ID`, mata uang `IDR`)

---

## 1. Ringkasan Eksekutif & Analisis PRD

**Cireng Favorit Attendance System** adalah aplikasi web full-stack berbasis **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, dan **Supabase (PostgreSQL + Auth + RLS)** untuk mendigitalisasi administrasi karyawan UMKM Cireng Favorit.

### Permasalahan yang Diselesaikan
1. Pencatatan kehadiran manual tidak efisien dan sulit dipantau secara *real-time*.
2. Risiko manipulasi, duplikasi, dan *titip absen*.
3. Inkonsistensi perhitungan insentif harian dan potongan gaji (termasuk keterlambatan dan kasbon).
4. Rekapitulasi penggajian lambat dan tidak terdokumentasi secara terstruktur.
5. Tidak ada jejak audit (*audit trail*) dan riwayat koreksi yang akuntabel.

### Sasaran Utama
- Digitalisasi absensi berbasis **Dynamic QR Code** (refresh setiap 5 detik, Base45 + HMAC-SHA256, validasi waktu server).
- Pemisahan kewenangan yang tegas antara **Super Admin**, **Admin**, dan **Employee** yang ditegakkan di server dan PostgreSQL **Row Level Security (RLS)**.
- Pengaturan gaji pokok, insentif harian, dan denda keterlambatan berbasis histori tanggal efektif (*effective-dated*).
- Pencatatan potongan (*deductions*) yang transparan dan wajib memiliki kategori serta keterangan.
- Kalkulasi payroll otomatis dengan *immutable snapshot* setelah diterbitkan (*published*), serta laporan & slip gaji PDF.

---

## 2. Identifikasi Aktor & Matriks Hak Akses

| Aktor | Deskripsi | Hak Akses Utama | Batasan Tegas |
| :--- | :--- | :--- | :--- |
| **Super Admin** | Pemilik / pengelola utama UMKM | Akses penuh seluruh modul: User & Role Management, Employee CRUD, Salary & Incentive Settings, Deduction Management, Attendance Sessions & QR, Koreksi Absensi, Payroll (Draft → Review → Publish → Revisi), Laporan PDF, dan Audit Logs. | Tidak boleh menghapus histori absensi/gaji atau memodifikasi data *published* tanpa mekanisme revisi resmi. |
| **Admin** | Staf operasional | Dashboard operasional, lihat/kelola karyawan sesuai kewenangan, kelola sesi absensi, tampilkan QR Code, lihat rekap & koreksi absensi (wajib alasan), catat potongan (jika diberi kewenangan), buat draft & review payroll, unduh laporan, akses absensi & slip pribadi. | Tidak dapat mengelola akun Super Admin; tidak dapat menaikkan role sendiri; tidak dapat mengubah nominal gaji/insentif; tidak dapat mengubah payroll *published*; tidak dapat mengubah/menghapus `audit_logs`. |
| **Employee** | Karyawan UMKM | Login, dashboard pribadi, scan QR (check-in & check-out), lihat status & riwayat absensi pribadi, unduh rekap absensi pribadi, lihat & unduh slip gaji pribadi yang sudah *published*, lihat rincian potongan pada slip gaji pribadi, kelola profil dasar. | Tidak dapat mengakses data karyawan lain; tidak dapat mengubah data gaji, insentif, potongan, atau absensi; tidak dapat melihat dashboard admin atau `audit_logs`. |
| **System (Server / Supabase)** | Lapisan backend Next.js & DB | Menghasilkan & memverifikasi token QR, mencatat waktu server, menghitung keterlambatan, menegakkan RLS & constraints, menjalankan transaksi payroll, mencatat `audit_logs`. | Tidak pernah menerima `employee_id` atau `role` dari input client sebagai sumber otoritas. |

---

## 3. Functional Requirements (FR)

### FR-01: Autentikasi & Manajemen Sesi
- **FR-01.1:** Login dan logout menggunakan Supabase Auth (email & password).
- **FR-01.2:** Manajemen sesi aman berbasis HTTP cookie (`@supabase/ssr`), termasuk penanganan *session expired* dan redirect ke `/login`.
- **FR-01.3:** Proteksi rute berbasis role di Proxy (`src/proxy.ts`), Server Components, Server Actions, dan Route Handlers.
- **FR-01.4:** Manajemen pengguna oleh Super Admin: buat akun, ubah data, aktifkan/nonaktifkan akun (`is_active`), atur role, dan hubungkan akun `profiles` dengan data `employees` (relasi `1:0..1`).
- **FR-01.5:** Profil pengguna pribadi (tidak menyimpan password di tabel `profiles`).

### FR-02: Dashboard Berbasis Role
- **FR-02.1 (Super Admin Dashboard):** Menampilkan statistik dari database: total karyawan aktif, hadir hari ini, terlambat, izin, sakit, tidak hadir, total penggajian periode berjalan, grafik kehadiran & keterlambatan, serta aktivitas terbaru.
- **FR-02.2 (Admin Dashboard):** Menampilkan total karyawan, statistik kehadiran & keterlambatan, sesi absensi aktif, ringkasan payroll, dan aktivitas operasional.
- **FR-02.3 (Employee Dashboard):** Menampilkan status kehadiran hari ini, waktu check-in & check-out, total kehadiran periode berjalan, total keterlambatan, total insentif, dan slip gaji terbaru.

### FR-03: Employee Management
- **FR-03.1:** Daftar karyawan dengan pencarian, filter status (`active`, `inactive`, `resigned`), dan pagination.
- **FR-03.2:** Tambah, lihat detail, edit, dan nonaktifkan karyawan (tanpa menghapus karyawan yang sudah memiliki histori).
- **FR-03.3:** Atribut wajib: `employee_code` (unik), `full_name`, `phone`, `address`, `position`, `join_date`, `employment_status`, dan relasi opsional `profile_id`.

### FR-04: Salary & Incentive Management
- **FR-04.1:** Hanya Super Admin yang dapat membuat/mengubah pengaturan gaji (`base_salary`, `daily_incentive`, `late_penalty_per_minute`) beserta tanggal efektif (`effective_from`, `effective_until`).
- **FR-04.2:** Penerapan massal (ke seluruh/sekelompok karyawan) maupun individual.
- **FR-04.3:** Setiap perubahan membuat baris histori baru (tidak menimpa histori lama) dan mencegah rentang tanggal efektif bertabrakan (*non-overlapping*).
- **FR-04.4:** Perubahan pengaturan gaji tidak memengaruhi payroll yang sudah berstatus `published`.

### FR-05: Deduction Management
- **FR-05.1:** Pencatatan potongan terpisah dengan kategori awal: `late`, `absence`, `loan` (kasbon), dan `other`.
- **FR-05.2:** Setiap potongan wajib memiliki karyawan, kategori, judul (`title`), keterangan/alasan (`description` tidak boleh kosong), nominal (`amount > 0`), tanggal potongan, pencatat (`created_by`), dan status (`pending`, `applied`, `void`).
- **FR-05.3:** Potongan dapat dikoreksi/di-void sebelum masuk payroll `published`, tidak dapat diterapkan dua kali, dan wajib tampil rinci di slip gaji karyawan.

### FR-06: Attendance Session & Dynamic QR Code
- **FR-06.1:** Pengelolaan sesi absensi (`scheduled`, `open`, `closed`, `cancelled`) lengkap dengan `work_date`, `start_time`, `end_time`, dan `check_in_deadline`.
- **FR-06.2:** QR Code hanya aktif ketika sesi berstatus `open`, diperbarui setiap **5 detik** menggunakan `TIME_STEP = floor(UnixTime / 5)`.
- **FR-06.3:** Format payload `SESSION_ID|TIME_STEP|HMAC_SIGNATURE` yang di-encode menggunakan **Base45** dengan signature **HMAC-SHA256** (secret hanya di server).

### FR-07: Attendance Scanner, Check-in/out & Recap
- **FR-07.1:** Karyawan melakukan scan QR melalui kamera pada halaman scanner; token dikirim ke server untuk dekode Base45, verifikasi HMAC, validasi `TIME_STEP` (dengan toleransi terbatas), validasi status sesi `open`, dan validasi status karyawan `active`.
- **FR-07.2:** Sistem mencatat waktu server pada `attendance_records` (maksimal 1 record per `employee_id` + `session_id`) dan mencatat log event immutable di `attendance_events` (`check_in` / `check_out`, sumber `qr_scan` / `manual`).
- **FR-07.3:** Check-out hanya dapat dilakukan setelah check-in; keterlambatan dihitung otomatis berdasarkan `check_in_at` vs `check_in_deadline`.
- **FR-07.4:** Rekap absensi harian, mingguan, dan bulanan dengan filter karyawan, status (`present`, `late`, `absent`, `permission`, `sick`), dan rentang tanggal.
- **FR-07.5:** Koreksi absensi oleh Super Admin / Admin wajib menyertakan alasan (`reason`) dan tersimpan di `attendance_adjustments`.

### FR-08: Payroll Management
- **FR-08.1:** Membuat periode payroll (`period_start`, `period_end`) dan mencegah duplikasi periode yang bertabrakan/sama tanpa mekanisme revisi.
- **FR-08.2:** Agregasi data absensi, pengambilan snapshot `salary_settings` yang berlaku, perhitungan `eligible_days × daily_incentive`, penghimpunan potongan `pending`, dan perhitungan `net_salary = total_base_salary + total_incentive - total_deductions`.
- **FR-08.3:** Alur status payroll: `draft` → `reviewed` → `published` → `revised`.
- **FR-08.4:** Setelah `published`, nilai perhitungan tersimpan sebagai `calculation_snapshot` (JSONB) dan `payroll_items`, serta menandai `deduction_entries` terkait menjadi `applied`.

### FR-09: PDF & Reporting
- **FR-09.1:** Menghasilkan PDF profesional untuk: Slip Gaji, Rekap Absensi, Laporan Keterlambatan, dan Laporan Penggajian.
- **FR-09.2:** Kontrol akses PDF ketat di server: Employee hanya dapat mengunduh slip gaji pribadinya yang sudah `published` serta rekap absensi pribadinya.

### FR-10: Audit Trail
- **FR-10.1:** Mencatat seluruh aksi sensitif (manajemen user/role, karyawan, perubahan gaji, potongan, koreksi absensi, perubahan status sesi, draft/review/publish/revisi payroll) ke tabel `audit_logs` beserta `old_values`, `new_values`, dan keterangan.
- **FR-10.2:** `audit_logs` bersifat *append-only* (tidak dapat diubah atau dihapus oleh Admin maupun Employee).

---

## 4. Non-Functional Requirements (NFR)

| Kategori | Kebutuhan |
| :--- | :--- |
| **Security** | Autentikasi server-side via Supabase Auth; otorisasi ganda (Next.js Server + PostgreSQL RLS); tidak ada `SUPABASE_SERVICE_ROLE_KEY` atau `QR_HMAC_SECRET` di client; validasi schema input di server (Zod); pencegahan replay/duplikasi absensi; rate limiting pada endpoint scan QR & login; audit logging lengkap; proteksi XSS/CSRF/SQLi. |
| **Data Integrity** | Semua nominal uang wajib `NUMERIC(15,2)` (dilarang `FLOAT`/`REAL`); semua operasi multi-tabel (payroll publish, check-in/out + event, koreksi + audit) berjalan dalam transaksi atomik di PostgreSQL (RPC/Function). |
| **Performance** | Pagination pada tabel data besar; indeks pada kolom filter/FK utama; hindari N+1 query; loading skeleton di setiap halaman asinkron; pemanfaatan Next.js App Router secara aman tanpa mencampur cache lintas pengguna. |
| **Reliability** | Error handling terstruktur dengan pesan berbahasa Indonesia yang jelas; empty state & error state di UI; dukungan backup PostgreSQL Supabase. |
| **Usability & UI/UX** | Desain minimalis, modern, konsisten dengan palet warna PRD (`Primary #3B82F6`, `Background #F8FAFC`, `Surface #FFFFFF`, dst.); responsif di Desktop (sidebar kiri), Tablet, dan Mobile (navigasi mobile, tabel beradaptasi menjadi card/list, scanner kamera nyaman). |
| **Maintainability** | TypeScript `strict: true`; hindari `any`; pemisahan jelas antara layer UI, Features/Services, Validation Schemas, Database/Supabase, dan Security/QR/PDF. |

---

## 5. Daftar Pertanyaan Bisnis yang Belum Terjawab (Wajib Konfirmasi Sebelum Phase 10 Payroll Final)

Sesuai bagian **6.4 PRD**, kebijakan bisnis berikut **tidak boleh dikarang** oleh AI dan perlu dikonfirmasi oleh Pemilik/Pengelola UMKM Cireng Favorit sebelum implementasi perhitungan payroll final (sebaiknya dijawab bertahap sebelum Phase 07/09/10):

1. **Periode Penggajian:** Apakah siklus payroll bulanan standar (tanggal 1–akhir bulan), cut-off khusus (misalnya tanggal 26–25), mingguan, atau dua mingguan?
2. **Hari yang Berhak Mendapatkan Insentif (*Eligible Days*):** Apakah status `present` dan `late` sama-sama mendapat insentif harian penuh, atau `late` tidak mendapat insentif / mendapat insentif bersyarat? Bagaimana jika karyawan check-in tetapi lupa check-out?
3. **Perlakuan Izin (`permission`):** Apakah izin memotong gaji pokok / tidak mendapat insentif harian / ada batas kuota izin berbayar?
4. **Perlakuan Sakit (`sick`):** Apakah sakit (dengan/tanpa surat keterangan) tetap mendapat insentif harian atau hanya gaji pokok?
5. **Perlakuan Ketidakhadiran (`absent` / Alpa):** Apakah ketidakhadiran tanpa keterangan hanya membuat insentif 0 pada hari tersebut, atau juga dikenakan potongan nominal tambahan (*absence deduction*)?
6. **Toleransi Keterlambatan:** Berapa menit masa tenggang (*grace period*) setelah jam mulai sesi sebelum dihitung terlambat, dan bagaimana pembulatan menit keterlambatan serta batas maksimal denda harian (jika ada)?
7. **Kebijakan Lupa Check-out:** Jika karyawan sudah check-in tetapi lupa melakukan check-out hingga sesi ditutup, apakah statusnya tetap dihitung hadir/eligible, diberi status khusus, atau wajib dikoreksi Admin terlebih dahulu?
8. **Kebijakan Kasbon (`loan`):** Apakah kasbon dipotong sekaligus dalam satu periode payroll atau dapat dicicil berkala, dan apakah ada batas maksimal potongan terhadap gaji bersih?
9. **Jadwal Kerja:** Apakah semua karyawan memakai jam kerja yang seragam per sesi absensi, atau ada shift berbeda (misalnya shift produksi pagi vs penjualan sore / jadwal per karyawan)?
10. **Penanganan Koreksi Setelah Payroll Diterbitkan (`published`):** Jika ditemukan kesalahan absensi atau potongan setelah payroll berstatus `published`, apakah penyesuaian dilakukan melalui fitur **Revisi Payroll** pada periode berjalan (membuat versi revisi) atau dikompensasikan sebagai item penyesuaian pada periode payroll berikutnya?
