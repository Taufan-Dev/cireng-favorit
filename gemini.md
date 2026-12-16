# GEMINI.md

# PRODUCT REQUIREMENTS DOCUMENT (PRD)

# CIR​ENG FAVORIT ATTENDANCE SYSTEM

**Project Type:** Full-Stack Web Application  
**Project Name:** Cireng Favorit Attendance System  
**Document Version:** 1.0  
**Development Approach:** Incremental Development  
**Primary Language:** Indonesian  
**Database:** Supabase PostgreSQL  
**Frontend:** Next.js + TypeScript + Tailwind CSS  
**Deployment Target:** Vercel

---

# 1. PROJECT OVERVIEW

## 1.1 Project Background

Cireng Favorit merupakan UMKM yang membutuhkan sistem digital untuk membantu proses pengelolaan karyawan, pencatatan kehadiran, dan penggajian.

Proses administrasi yang masih dilakukan secara manual berpotensi menimbulkan beberapa permasalahan, seperti:

- Pencatatan kehadiran yang kurang efisien.
- Kesulitan memantau kehadiran karyawan.
- Risiko manipulasi atau duplikasi absensi.
- Perhitungan insentif dan potongan yang tidak konsisten.
- Kesulitan melakukan rekapitulasi gaji.
- Tidak tersedianya dokumentasi penggajian yang terstruktur.

Oleh karena itu, dikembangkan aplikasi Cireng Favorit Attendance System.

Aplikasi ini merupakan sistem informasi berbasis web yang mengintegrasikan pengelolaan karyawan, absensi menggunakan QR Code dinamis, pengaturan insentif, pencatatan potongan, perhitungan gaji otomatis, serta laporan digital.

## 1.2 Product Vision

Membangun sistem administrasi karyawan yang terintegrasi, transparan, efisien, dan mudah digunakan oleh UMKM Cireng Favorit.

## 1.3 Product Goals

Tujuan utama:

1. Mendigitalisasi proses absensi karyawan.
2. Mengurangi ketergantungan pada pencatatan manual.
3. Mempermudah pengelolaan data karyawan.
4. Mempermudah pengaturan gaji pokok dan insentif harian.
5. Menyediakan pencatatan potongan gaji yang transparan.
6. Mengotomatisasi perhitungan penggajian.
7. Menyediakan laporan absensi dan penggajian.
8. Meningkatkan keamanan dan akurasi data administrasi.

## 1.4 Target Users

- Pemilik UMKM Cireng Favorit.
- Super Admin.
- Admin operasional.
- Karyawan.

---

# 2. TECHNOLOGY STACK

Gunakan teknologi berikut.

## 2.1 Frontend

- Next.js App Router.
- React.
- TypeScript.
- Tailwind CSS.
- Lucide React untuk icon.
- Library QR Code Generator.
- Library QR Code Scanner.
- Library chart untuk visualisasi data.

## 2.2 Backend

Gunakan Next.js sebagai application layer untuk:

- Server-side rendering.
- Server Components.
- Server Actions apabila sesuai.
- Route Handlers.
- Business logic.
- Validasi data.
- Proses absensi.
- Proses penggajian.
- Integrasi database.

## 2.3 Database & Authentication

Gunakan Supabase:

- PostgreSQL.
- Supabase Authentication.
- Supabase Row Level Security.
- Supabase Storage apabila diperlukan.

## 2.4 QR Security

Gunakan:

- Base45 Encoding.
- HMAC-SHA256.
- Dynamic QR Code.
- Server-side token verification.

## 2.5 PDF

Gunakan library PDF yang kompatibel dengan Next.js untuk:

- Slip gaji.
- Rekap absensi.
- Laporan penggajian.

## 2.6 Deployment

- GitHub untuk version control.
- Vercel untuk deployment.
- Supabase untuk database dan authentication.

Gunakan versi dependency yang stabil dan kompatibel. Periksa dokumentasi resmi apabila terdapat breaking changes.

---

# 3. DEVELOPMENT RULES

## 3.1 Installation Responsibility

SEMUA INSTALASI DAN KONFIGURASI LINGKUNGAN DILAKUKAN OLEH SAYA SECARA MANUAL.

Kamu bertindak sebagai AI development assistant yang memberikan instruksi dan membantu mengembangkan source code.

Kamu tidak boleh:

- Menjalankan create-next-app.
- Menjalankan npm install atau package installation tanpa instruksi eksplisit.
- Mengubah konfigurasi environment komputer saya tanpa persetujuan.
- Membuat akun Supabase, GitHub, atau Vercel.
- Melakukan deployment tanpa persetujuan.
- Mengakses password atau secret milik saya.
- Memasukkan API key atau secret ke source code.
- Menghapus file konfigurasi penting tanpa persetujuan.

Jika suatu fitur membutuhkan package:

1. Jelaskan package yang dibutuhkan.
2. Jelaskan kegunaannya.
3. Berikan perintah instalasi.
4. Tunggu saya menjalankan instalasi.
5. Lanjutkan setelah saya mengonfirmasi.

Kamu boleh membaca dan memeriksa project yang tersedia.

Kamu boleh membuat dan mengubah source code sesuai phase setelah prasyaratnya terpenuhi.

## 3.2 Development Workflow

- Kerjakan satu phase pada satu waktu.
- Jangan melewati phase.
- Jangan membuat semua fitur sekaligus.
- Analisis terlebih dahulu sebelum melakukan perubahan.
- Jangan merusak fitur yang sudah selesai.
- Gunakan reusable components.
- Gunakan TypeScript strict.
- Hindari penggunaan any tanpa alasan teknis.
- Terapkan validasi server-side.
- Terapkan error handling.
- Terapkan loading state.
- Terapkan empty state.
- Terapkan responsive layout.
- Buat dokumentasi setiap phase.
- Lakukan testing setiap phase.

Setelah menyelesaikan satu phase, berhenti dan tunggu persetujuan saya.

---

# 4. USER ROLES & ACCESS CONTROL

Aplikasi memiliki tiga role.

## 4.1 SUPER ADMIN

Super Admin merupakan pemilik atau pengelola utama sistem.

Hak akses:

### Dashboard

- Melihat seluruh statistik.
- Melihat jumlah karyawan.
- Melihat statistik absensi.
- Melihat keterlambatan.
- Melihat ketidakhadiran.
- Melihat ringkasan penggajian.
- Melihat aktivitas terbaru.

### User Management

- Membuat akun.
- Mengubah akun.
- Menonaktifkan akun.
- Mengatur role.
- Menghubungkan akun dengan karyawan.

### Employee Management

- Tambah karyawan.
- Edit karyawan.
- Melihat detail karyawan.
- Menonaktifkan karyawan.
- Melihat riwayat karyawan.

### Salary Management

- Mengatur gaji pokok.
- Mengatur nominal insentif harian.
- Mengatur denda keterlambatan.
- Mengatur kebijakan penggajian.
- Melihat histori perubahan nominal.

### Deduction Management

- Membuat potongan.
- Mengatur jenis potongan.
- Mengatur nominal potongan.
- Mengisi keterangan potongan.
- Mengoreksi potongan sebelum payroll diterbitkan.
- Melihat histori potongan.

### Attendance Management

- Membuat sesi absensi.
- Membuka dan menutup sesi.
- Menampilkan QR Code.
- Melihat seluruh absensi.
- Mengoreksi absensi.
- Melihat histori koreksi.

### Payroll Management

- Membuat periode payroll.
- Menghitung gaji otomatis.
- Melakukan review.
- Menerbitkan payroll.
- Melakukan revisi payroll.
- Mengunduh laporan payroll.

### Reporting

- Laporan absensi.
- Laporan keterlambatan.
- Laporan gaji.
- Slip gaji.
- Audit log.

## 4.2 ADMIN

Admin bertugas membantu operasional.

Hak akses:

- Melihat dashboard operasional.
- Melihat data karyawan.
- Mengelola data karyawan sesuai kewenangan.
- Mengelola sesi absensi.
- Menghasilkan QR Code.
- Melihat rekap absensi.
- Melakukan koreksi absensi dengan alasan.
- Mencatat potongan karyawan jika diberikan kewenangan.
- Membuat draft payroll.
- Melakukan review payroll.
- Menerbitkan payroll jika diberikan kewenangan.
- Mengunduh laporan.
- Melihat data pribadi.

Batasan:

- Tidak dapat mengelola Super Admin.
- Tidak dapat menaikkan role sendiri.
- Tidak dapat mengubah nominal insentif yang menjadi kewenangan Super Admin.
- Tidak dapat mengubah payroll yang telah diterbitkan secara langsung.
- Tidak dapat menghapus audit log.

## 4.3 EMPLOYEE

Karyawan hanya dapat mengakses data pribadi.

Hak akses:

- Login.
- Melihat dashboard pribadi.
- Melakukan scan QR.
- Check-in.
- Check-out.
- Melihat status kehadiran.
- Melihat riwayat absensi pribadi.
- Mengunduh rekap absensi pribadi.
- Melihat slip gaji yang sudah diterbitkan.
- Mengunduh slip gaji pribadi.

Batasan:

- Tidak dapat mengakses data karyawan lain.
- Tidak dapat mengubah data penggajian.
- Tidak dapat mengubah nominal insentif.
- Tidak dapat membuat potongan.
- Tidak dapat melihat dashboard administrasi.
- Tidak dapat mengakses audit log.

PENTING:
Seluruh pembatasan role wajib dilakukan di server dan database melalui RLS, bukan hanya menyembunyikan menu frontend.

---

# 5. FUNCTIONAL REQUIREMENTS

## 5.1 Authentication

Fitur:

- Login.
- Logout.
- Session management.
- Protected routes.
- Role-based access control.
- Profil pengguna.
- Validasi autentikasi.
- Penanganan session expired.

Gunakan Supabase Authentication.

Jangan menyimpan password dalam tabel profiles.

## 5.2 Dashboard

### Super Admin Dashboard

Tampilkan:

- Total karyawan aktif.
- Jumlah hadir hari ini.
- Jumlah terlambat.
- Jumlah izin.
- Jumlah sakit.
- Jumlah tidak hadir.
- Total penggajian periode berjalan.
- Grafik kehadiran.
- Grafik keterlambatan.
- Aktivitas terbaru.

### Admin Dashboard

Tampilkan:

- Total karyawan.
- Statistik kehadiran.
- Statistik keterlambatan.
- Sesi absensi aktif.
- Ringkasan payroll.
- Aktivitas operasional.

### Employee Dashboard

Tampilkan:

- Status kehadiran hari ini.
- Waktu check-in.
- Waktu check-out.
- Total kehadiran periode berjalan.
- Total keterlambatan.
- Total insentif.
- Slip gaji terbaru.

Semua statistik harus berasal dari database.

## 5.3 Employee Management

Fitur:

- Daftar karyawan.
- Pencarian.
- Filter status.
- Pagination.
- Tambah karyawan.
- Edit karyawan.
- Detail karyawan.
- Nonaktifkan karyawan.
- Hubungkan akun.

Informasi:

- Kode karyawan.
- Nama.
- Nomor telepon.
- Alamat.
- Jabatan.
- Tanggal bergabung.
- Status.
- Akun terkait.

## 5.4 Salary Management

Super Admin dapat mengatur:

- Gaji pokok.
- Insentif harian.
- Denda keterlambatan per menit.
- Tanggal efektif pengaturan.

Ketentuan insentif:

- Nominal ditentukan Super Admin.
- Dapat diterapkan ke semua karyawan.
- Dapat diterapkan secara individual.
- Memiliki tanggal mulai berlaku.
- Perubahan menyimpan histori.
- Perubahan tidak mengubah payroll yang sudah diterbitkan.

## 5.5 Deduction Management

Sistem harus memiliki fitur pencatatan potongan secara terpisah.

Kategori awal:

- Late.
- Absence.
- Loan.
- Other.

Setiap potongan wajib memiliki:

- Karyawan.
- Kategori.
- Nama potongan.
- Keterangan atau alasan.
- Nominal.
- Tanggal.
- Periode payroll terkait jika sudah ditentukan.
- Pencatat.
- Status.

Contoh:

Potongan keterlambatan:

- Jenis: Late.
- Keterangan: Terlambat 15 menit.
- Nominal: Rp7.500.

Potongan kasbon:

- Jenis: Loan.
- Keterangan: Pengembalian kasbon bulan berjalan.
- Nominal: Rp100.000.

Potongan lainnya:

- Jenis: Other.
- Keterangan: Harus dijelaskan secara spesifik.
- Nominal: Rp25.000.

Potongan tidak boleh hanya berupa angka tanpa alasan.

Karyawan harus dapat melihat rincian potongan pada slip gaji pribadinya.

## 5.6 Attendance Session Management

Fitur:

- Membuat sesi.
- Mengubah sesi.
- Membuka sesi.
- Menutup sesi.
- Membatalkan sesi.
- Mengatur jadwal.
- Mengatur batas keterlambatan.

Status:

- Scheduled.
- Open.
- Closed.
- Cancelled.

## 5.7 Dynamic QR Code

QR Code harus:

- Berubah setiap 5 detik.
- Terhubung dengan sesi absensi.
- Memiliki signature.
- Divalidasi server.
- Tidak dapat digunakan setelah kedaluwarsa.

Format payload:

SESSION_ID|TIME_STEP|HMAC_SIGNATURE

TIME_STEP:

floor(UnixTime / 5)

Gunakan Base45 dan HMAC-SHA256.

Base45 hanya encoding, bukan enkripsi.

Secret HMAC hanya boleh disimpan di server.

## 5.8 Attendance Scanner

Fitur:

- Mengakses kamera.
- Scan QR.
- Validasi token.
- Check-in.
- Check-out.
- Mencatat waktu server.
- Menghitung keterlambatan.
- Mencegah absensi ganda.

Status:

- Present.
- Late.
- Absent.
- Permission.
- Sick.

## 5.9 Attendance Recap

Fitur:

- Rekap harian.
- Rekap mingguan.
- Rekap bulanan.
- Filter karyawan.
- Filter status.
- Filter tanggal.
- Detail absensi.
- Koreksi absensi.
- Riwayat koreksi.

## 5.10 Payroll Management

Fitur:

- Membuat periode payroll.
- Mengambil data kehadiran.
- Mengambil pengaturan gaji yang berlaku.
- Menghitung insentif.
- Menghitung potongan.
- Menghitung gaji bersih.
- Membuat draft.
- Review.
- Publish.
- Revisi.
- Riwayat payroll.

## 5.11 PDF & Reporting

Dokumen:

- Slip gaji.
- Rekap absensi.
- Laporan keterlambatan.
- Laporan penggajian.

PDF harus memiliki desain profesional dan informasi yang jelas.

Employee hanya dapat mengakses dokumen pribadinya.

---

# 6. BUSINESS RULES

## 6.1 Attendance Rules

1. Setiap sesi memiliki jadwal kerja.
2. QR hanya aktif ketika sesi berstatus Open.
3. Check-in harus divalidasi server.
4. Check-out hanya dapat dilakukan setelah check-in.
5. Setiap karyawan hanya memiliki satu record absensi per sesi.
6. Waktu absensi menggunakan waktu server.
7. Keterlambatan dihitung berdasarkan waktu check-in dan batas keterlambatan.
8. Koreksi absensi harus memiliki alasan.
9. Status Absent ditentukan setelah sesi berakhir atau melalui proses administrasi yang sah.
10. Status Permission dan Sick harus memiliki dokumentasi atau keterangan sesuai kebijakan.

Jangan mengasumsikan semua karyawan memiliki jadwal yang sama. Sediakan kemungkinan pengembangan jadwal kerja per karyawan.

## 6.2 Incentive Rules

Nominal insentif ditentukan Super Admin.

Formula:

TOTAL INSENTIF = ELIGIBLE DAYS × DAILY INCENTIVE

Contoh:

Insentif harian: Rp15.000.

Hari yang memenuhi syarat: 24 hari.

Total insentif:

24 × Rp15.000 = Rp360.000.

Kebijakan hari yang memenuhi syarat harus dapat dikonfigurasi.

Jangan mengasumsikan izin atau sakit otomatis mendapatkan insentif.

## 6.3 Deduction Rules

Potongan terdiri dari:

- Potongan otomatis keterlambatan.
- Potongan manual berdasarkan transaksi atau kebijakan.
- Potongan kasbon.
- Potongan ketidakhadiran jika kebijakan mengizinkan.
- Potongan lainnya.

Setiap potongan harus memiliki keterangan dan pencatat.

Potongan yang sudah masuk payroll published tidak boleh diubah diam-diam.

## 6.4 Payroll Formula

TOTAL GAJI = GAJI POKOK + TOTAL INSENTIF - TOTAL POTONGAN

Contoh:

Gaji pokok: Rp1.500.000.

Insentif harian: Rp15.000.

Eligible days: 24.

Total insentif: Rp360.000.

Potongan keterlambatan: Rp7.500.

Potongan kasbon: Rp100.000.

Total potongan: Rp107.500.

Gaji bersih:

Rp1.500.000 + Rp360.000 - Rp107.500 = Rp1.752.500.

Tampilkan rincian seluruh perhitungan.

Sebelum implementasi payroll final, minta konfirmasi saya tentang:

- Periode penggajian.
- Hari yang berhak mendapatkan insentif.
- Perlakuan izin.
- Perlakuan sakit.
- Perlakuan ketidakhadiran.
- Toleransi keterlambatan.
- Kebijakan lupa check-out.
- Kebijakan kasbon.
- Jadwal kerja.
- Penanganan koreksi setelah payroll diterbitkan.

Jangan mengarang kebijakan bisnis.

---

# 7. DATABASE DESIGN — SUPABASE POSTGRESQL

Gunakan database relasional.

Gunakan UUID sebagai primary key.

Gunakan:

- NUMERIC(15,2) untuk nominal uang.
- DATE untuk tanggal kalender.
- TIMESTAMPTZ untuk waktu.
- JSONB untuk snapshot dan data audit.
- Foreign key.
- Unique constraint.
- Check constraint.
- Index.
- RLS.

Semua nominal uang tidak boleh menggunakan FLOAT atau REAL.

## 7.1 TABLE: profiles

Menyimpan identitas dan role pengguna.

Kolom:

- id UUID PRIMARY KEY REFERENCES auth.users(id).
- full_name VARCHAR(150).
- email VARCHAR(255).
- phone VARCHAR(20).
- role ENUM: super_admin, admin, employee.
- is_active BOOLEAN DEFAULT TRUE.
- created_at TIMESTAMPTZ.
- updated_at TIMESTAMPTZ.

Relasi:

- Satu profiles terhubung dengan maksimal satu employee.

## 7.2 TABLE: employees

Menyimpan data karyawan.

Kolom:

- id UUID PRIMARY KEY.
- profile_id UUID UNIQUE REFERENCES profiles(id), nullable.
- employee_code VARCHAR(30) UNIQUE.
- full_name VARCHAR(150).
- phone VARCHAR(20).
- address TEXT.
- position VARCHAR(100).
- join_date DATE.
- employment_status ENUM: active, inactive, resigned.
- created_at TIMESTAMPTZ.
- updated_at TIMESTAMPTZ.

Karyawan yang sudah memiliki histori tidak boleh dihapus sembarangan.

## 7.3 TABLE: salary_settings

Menyimpan histori pengaturan gaji setiap karyawan.

Kolom:

- id UUID PRIMARY KEY.
- employee_id UUID REFERENCES employees(id).
- base_salary NUMERIC(15,2).
- daily_incentive NUMERIC(15,2).
- late_penalty_per_minute NUMERIC(15,2).
- effective_from DATE.
- effective_until DATE NULL.
- notes TEXT.
- created_by UUID REFERENCES profiles(id).
- created_at TIMESTAMPTZ.

Ketentuan:

- Hanya Super Admin yang dapat mengubah nominal.
- Setiap perubahan membuat histori baru.
- Jangan menimpa histori pengaturan lama.
- Tanggal efektif tidak boleh bertabrakan untuk pengaturan karyawan yang sama.
- Nominal tidak boleh negatif.

## 7.4 TABLE: attendance_sessions

Kolom:

- id UUID PRIMARY KEY.
- session_name VARCHAR(150).
- work_date DATE.
- start_time TIMESTAMPTZ.
- end_time TIMESTAMPTZ.
- check_in_deadline TIMESTAMPTZ.
- status ENUM: scheduled, open, closed, cancelled.
- created_by UUID REFERENCES profiles(id).
- opened_at TIMESTAMPTZ.
- closed_at TIMESTAMPTZ.
- created_at TIMESTAMPTZ.
- updated_at TIMESTAMPTZ.

## 7.5 TABLE: attendance_records

Menyimpan rekap absensi per karyawan per sesi.

Kolom:

- id UUID PRIMARY KEY.
- employee_id UUID REFERENCES employees(id).
- session_id UUID REFERENCES attendance_sessions(id).
- status ENUM: present, late, absent, permission, sick.
- check_in_at TIMESTAMPTZ NULL.
- check_out_at TIMESTAMPTZ NULL.
- late_minutes INTEGER DEFAULT 0.
- notes TEXT.
- created_at TIMESTAMPTZ.
- updated_at TIMESTAMPTZ.

Constraint:
UNIQUE(employee_id, session_id).

## 7.6 TABLE: attendance_events

Menyimpan histori setiap peristiwa absensi.

Kolom:

- id UUID PRIMARY KEY.
- attendance_record_id UUID REFERENCES attendance_records(id).
- event_type ENUM: check_in, check_out.
- event_time TIMESTAMPTZ.
- source ENUM: qr_scan, manual.
- token_time_step BIGINT NULL.
- created_by UUID REFERENCES profiles(id).
- created_at TIMESTAMPTZ.

Data event tidak boleh dihapus untuk menghilangkan histori.

## 7.7 TABLE: attendance_adjustments

Menyimpan koreksi absensi.

Kolom:

- id UUID PRIMARY KEY.
- attendance_record_id UUID REFERENCES attendance_records(id).
- previous_status VARCHAR(30).
- new_status VARCHAR(30).
- previous_check_in TIMESTAMPTZ.
- new_check_in TIMESTAMPTZ.
- previous_check_out TIMESTAMPTZ.
- new_check_out TIMESTAMPTZ.
- reason TEXT NOT NULL.
- adjusted_by UUID REFERENCES profiles(id).
- created_at TIMESTAMPTZ.

## 7.8 TABLE: deduction_entries

Mencatat transaksi potongan.

Kolom:

- id UUID PRIMARY KEY.
- employee_id UUID REFERENCES employees(id).
- deduction_type ENUM: late, absence, loan, other.
- title VARCHAR(150) NOT NULL.
- description TEXT NOT NULL.
- amount NUMERIC(15,2) NOT NULL.
- deduction_date DATE.
- payroll_period_start DATE NULL.
- payroll_period_end DATE NULL.
- status ENUM: pending, applied, void.
- created_by UUID REFERENCES profiles(id).
- created_at TIMESTAMPTZ.
- updated_at TIMESTAMPTZ.

Aturan:

- Keterangan wajib.
- Nominal harus lebih besar dari nol.
- Pencatat wajib diketahui.
- Potongan tidak boleh diterapkan dua kali.
- Potongan yang sudah diterbitkan dalam payroll tidak dapat diedit secara langsung.

## 7.9 TABLE: payrolls

Menyimpan periode penggajian.

Kolom:

- id UUID PRIMARY KEY.
- period_start DATE.
- period_end DATE.
- status ENUM: draft, reviewed, published, revised.
- total_employees INTEGER.
- total_base_salary NUMERIC(15,2).
- total_incentive NUMERIC(15,2).
- total_deductions NUMERIC(15,2).
- grand_total NUMERIC(15,2).
- created_by UUID REFERENCES profiles(id).
- reviewed_by UUID REFERENCES profiles(id).
- published_by UUID REFERENCES profiles(id).
- published_at TIMESTAMPTZ.
- notes TEXT.
- created_at TIMESTAMPTZ.
- updated_at TIMESTAMPTZ.

## 7.10 TABLE: payroll_details

Menyimpan perhitungan gaji per karyawan.

Kolom:

- id UUID PRIMARY KEY.
- payroll_id UUID REFERENCES payrolls(id).
- employee_id UUID REFERENCES employees(id).
- base_salary_snapshot NUMERIC(15,2).
- daily_incentive_snapshot NUMERIC(15,2).
- eligible_days INTEGER.
- total_late_minutes INTEGER.
- total_base_salary NUMERIC(15,2).
- total_incentive NUMERIC(15,2).
- total_deductions NUMERIC(15,2).
- net_salary NUMERIC(15,2).
- calculation_snapshot JSONB.
- created_at TIMESTAMPTZ.
- updated_at TIMESTAMPTZ.

Constraint:
UNIQUE(payroll_id, employee_id).

Snapshot menyimpan nilai yang benar-benar digunakan dalam perhitungan payroll.

## 7.11 TABLE: payroll_items

Menyimpan detail komponen penghasilan dan potongan.

Kolom:

- id UUID PRIMARY KEY.
- payroll_detail_id UUID REFERENCES payroll_details(id).
- deduction_entry_id UUID REFERENCES deduction_entries(id), nullable.
- item_type ENUM: earning, deduction.
- category VARCHAR(50).
- title VARCHAR(150).
- description TEXT.
- quantity NUMERIC(12,2).
- unit_amount NUMERIC(15,2).
- amount NUMERIC(15,2).
- created_at TIMESTAMPTZ.

Contoh:

- Gaji pokok.
- Insentif harian.
- Potongan keterlambatan.
- Potongan kasbon.
- Potongan lainnya.

Semua potongan wajib memiliki rincian dan keterangan.

## 7.12 TABLE: audit_logs

Kolom:

- id UUID PRIMARY KEY.
- user_id UUID REFERENCES profiles(id).
- action VARCHAR(100).
- entity_type VARCHAR(100).
- entity_id UUID NULL.
- old_values JSONB.
- new_values JSONB.
- description TEXT.
- ip_address INET NULL.
- created_at TIMESTAMPTZ.

Audit log tidak boleh dimodifikasi atau dihapus oleh Admin dan Employee.

## 7.13 ADDITIONAL TABLES

Evaluasi kebutuhan tabel tambahan:

- employee_schedules.
- payroll_policies.
- payroll_revisions.
- qr_token_nonces jika dibutuhkan untuk pencegahan replay.

Tambahkan tabel hanya jika ada kebutuhan bisnis atau teknis yang jelas.

## 7.14 DATABASE RELATIONSHIPS

Relasi utama:

- auth.users 1:1 profiles.
- profiles 1:0..1 employees.
- employees 1:N salary_settings.
- employees 1:N attendance_records.
- attendance_sessions 1:N attendance_records.
- attendance_records 1:N attendance_events.
- attendance_records 1:N attendance_adjustments.
- employees 1:N deduction_entries.
- payrolls 1:N payroll_details.
- employees 1:N payroll_details.
- payroll_details 1:N payroll_items.
- deduction_entries 1:0..1 payroll_items.
- profiles 1:N audit_logs.

Buat ERD dalam format Mermaid dan dokumentasikan seluruh foreign key.

## 7.15 DATABASE CONSTRAINTS

Wajib:

- employee_code unik.
- profile_id unik apabila tidak null.
- Kombinasi employee_id dan session_id unik pada attendance_records.
- Kombinasi payroll_id dan employee_id unik.
- Nominal uang tidak negatif.
- late_minutes tidak negatif.
- end_time tidak lebih awal dari start_time.
- effective_until tidak lebih awal dari effective_from.
- Keterangan potongan wajib.
- Koreksi absensi wajib memiliki alasan.
- Hindari pengaturan gaji efektif yang saling tumpang tindih.
- Cegah potongan diterapkan dua kali.
- Cegah payroll duplikat.

Gunakan transaksi database untuk operasi yang memerlukan konsistensi.

## 7.16 INDEXING

Buat index untuk:

- profiles.role.
- employees.employee_code.
- employees.employment_status.
- attendance_sessions.work_date.
- attendance_sessions.status.
- attendance_records.employee_id.
- attendance_records.session_id.
- attendance_records.status.
- attendance_events.attendance_record_id.
- deduction_entries.employee_id.
- deduction_entries.deduction_date.
- payrolls.period_start.
- payrolls.period_end.
- payroll_details.payroll_id.
- payroll_details.employee_id.
- audit_logs.user_id.
- audit_logs.created_at.

## 7.17 RLS POLICIES

Aktifkan RLS pada seluruh tabel operasional.

Super Admin:

- Akses seluruh data.
- Kelola seluruh konfigurasi.
- Kelola seluruh karyawan.
- Kelola penggajian.
- Kelola insentif dan potongan.

Admin:

- Akses data operasional sesuai kewenangan.
- Kelola absensi.
- Kelola sesi absensi.
- Mencatat potongan jika diizinkan.
- Tidak dapat mengubah konfigurasi khusus Super Admin tanpa izin.

Employee:

- Hanya membaca profil pribadi.
- Hanya membaca absensi pribadi.
- Hanya membaca payroll pribadi yang telah diterbitkan.
- Tidak dapat membaca data karyawan lain.
- Tidak dapat mengubah penggajian.

Jangan menggunakan role dari input frontend sebagai sumber otorisasi.

Gunakan server-side authorization dan RLS.

Jangan memberikan hak akses menggunakan service role key pada browser.

## 7.18 MIGRATION & SEED

Gunakan database migrations.

Urutan migration:

1. profiles.
2. employees.
3. salary_settings.
4. attendance_sessions.
5. attendance_records.
6. attendance_events.
7. attendance_adjustments.
8. deduction_entries.
9. payrolls.
10. payroll_details.
11. payroll_items.
12. audit_logs.
13. Constraints.
14. Indexes.
15. RLS policies.

Seed hanya untuk development.

Jangan memasukkan password asli atau secret ke seed.

Sediakan cara pembuatan Super Admin yang aman.

---

# 8. QR CODE SECURITY ARCHITECTURE

## 8.1 Token Format

SESSION_ID|TIME_STEP|HMAC_SIGNATURE

TIME_STEP:

floor(UnixTime / 5)

## 8.2 Generation Flow

1. Admin membuka sesi.
2. Server menghasilkan token.
3. Server menghitung HMAC-SHA256.
4. Payload di-encode Base45.
5. Frontend menampilkan QR.
6. QR diperbarui setiap 5 detik.

## 8.3 Validation Flow

1. Employee login.
2. Employee scan QR.
3. Token dikirim ke server.
4. Server melakukan decoding.
5. Server memverifikasi signature.
6. Server memverifikasi time step.
7. Server memeriksa sesi.
8. Server memeriksa status employee.
9. Server memeriksa duplikasi absensi.
10. Server menyimpan event absensi.

## 8.4 Security Rules

- Secret hanya berada di server.
- Jangan expose HMAC secret ke client.
- Validasi waktu menggunakan server.
- Gunakan waktu toleransi yang terkonfigurasi secara terbatas untuk perbedaan waktu perangkat dan jaringan.
- Terapkan rate limiting.
- Cegah duplikasi.
- Validasi session aktif.
- Gunakan transaksi database.
- Identitas employee berasal dari Supabase Auth.
- Jangan mempercayai employee_id dari request client.
- Pertimbangkan QR token nonce atau mekanisme tambahan jika dibutuhkan.

Dynamic QR bukan jaminan mutlak anti-titip absen. QR screenshot masih mungkin digunakan selama token berlaku. Dokumentasikan keterbatasan tersebut.

---

# 9. UI/UX REQUIREMENTS

## 9.1 Design Direction

Gunakan desain:

- Modern.
- Minimalis.
- Profesional.
- Bersih.
- Mudah dipahami.
- Responsif.
- Konsisten.

Hindari tampilan yang terlalu ramai atau terlalu dekoratif.

## 9.2 Color Palette

Primary: #3B82F6  
Primary Dark: #1D4ED8  
Background: #F8FAFC  
Surface: #FFFFFF  
Text Primary: #0F172A  
Text Secondary: #64748B  
Border: #E2E8F0  
Success: #16A34A  
Warning: #F59E0B  
Danger: #EF4444

## 9.3 Desktop Layout

- Sidebar kiri.
- Header.
- Main content.
- Dashboard cards.
- Tables.
- Charts.
- Modal.
- Dropdown.

## 9.4 Mobile Layout

- Mobile navigation.
- Layout satu kolom.
- Tombol mudah dijangkau.
- Scanner kamera yang nyaman.
- Data table dapat menjadi card/list.
- Form mudah diisi.

## 9.5 Reusable Components

Buat:

- Button.
- Input.
- Select.
- Textarea.
- Modal.
- Dialog.
- Badge.
- Card.
- Table.
- Pagination.
- Dropdown.
- Toast.
- Loading skeleton.
- Empty state.
- Error state.
- Confirmation dialog.
- Date picker.

## 9.6 Pages

Buat halaman sesuai role:

Public:

- Login.

Super Admin:

- Dashboard.
- Users.
- Employees.
- Salary Settings.
- Deduction Management.
- Attendance Sessions.
- QR Display.
- Attendance Recap.
- Attendance Adjustments.
- Payroll.
- Payroll Detail.
- Reports.
- Audit Logs.
- My Attendance.
- My Payslips.
- Settings.

Admin:

- Dashboard.
- Employees.
- Attendance Sessions.
- QR Display.
- Attendance Recap.
- Attendance Adjustments.
- Deduction Management sesuai izin.
- Payroll sesuai izin.
- Reports.
- My Attendance.
- My Payslips.

Employee:

- Dashboard.
- QR Scanner.
- My Attendance.
- My Payslips.
- Profile.

Jangan tampilkan halaman yang tidak sesuai role.

---

# 10. SYSTEM ARCHITECTURE & CODE ORGANIZATION

Gunakan Next.js App Router.

Pisahkan:

- Presentation layer.
- Business logic.
- Database access.
- Authentication.
- Authorization.
- Validation.
- Utilities.
- Types.

Usulan struktur:

src/
app/
(auth)/
login/
(dashboard)/
super-admin/
admin/
employee/
api/
components/
ui/
layout/
dashboard/
attendance/
payroll/
employees/
features/
auth/
employees/
salary/
attendance/
deductions/
payroll/
reports/
lib/
supabase/
auth/
security/
qr/
pdf/
utils/
services/
schemas/
types/
hooks/

Boleh menyesuaikan struktur jika ada alasan teknis.

Gunakan reusable components dan service functions.

Jangan menempatkan semua business logic di dalam satu file page.

Validasi input menggunakan schema validation library apabila diperlukan.

---

# 11. NON-FUNCTIONAL REQUIREMENTS

## 11.1 Security

- Server-side authentication.
- Role-based authorization.
- RLS.
- Secure session management.
- Input validation.
- SQL injection protection melalui query/API yang aman.
- XSS protection.
- CSRF protection sesuai mekanisme yang digunakan.
- Secret management.
- Rate limiting.
- Audit logging.
- Access control untuk file PDF.

## 11.2 Performance

- Optimasi query.
- Pagination.
- Hindari N+1 query.
- Gunakan loading skeleton.
- Optimasi komponen.
- Hindari request yang tidak diperlukan.
- Gunakan caching secara tepat tanpa mencampur data antar pengguna.

## 11.3 Reliability

- Error handling.
- Transaction management.
- Data validation.
- Consistent payroll calculation.
- Database constraints.
- Backup strategy.

## 11.4 Usability

- Responsive.
- Accessible.
- Navigasi sederhana.
- Bahasa antarmuka Indonesia.
- Format rupiah IDR.
- Format tanggal Indonesia.
- Pesan error yang mudah dimengerti.

---

# 12. DEVELOPMENT PHASES

Kerjakan proyek dari Phase 01 sampai Phase 13 secara berurutan.

Jangan melanjutkan phase sebelum saya menyetujui hasil phase sebelumnya.

## PHASE 01 — PROJECT PLANNING & ARCHITECTURE

Tujuan:
Menyusun perencanaan sistem.

Tugas:

1. Analisis seluruh PRD.
2. Identifikasi aktor.
3. Buat use case.
4. Buat functional requirements.
5. Buat non-functional requirements.
6. Buat system architecture.
7. Buat application flow.
8. Buat database architecture.
9. Buat ERD.
10. Buat struktur folder.
11. Buat dependency plan.
12. Buat security architecture.
13. Catat pertanyaan bisnis yang belum terjawab.

Dokumentasi:

- PROJECT_REQUIREMENTS.md
- SYSTEM_ARCHITECTURE.md
- DATABASE_DESIGN.md
- DATABASE_RELATIONSHIP.md
- USE_CASES.md
- DEVELOPMENT_ROADMAP.md

Jangan instal package dan jangan implementasikan seluruh fitur.

## PHASE 02 — PROJECT SETUP & UI FOUNDATION

Prasyarat:
Project Next.js sudah saya buat dan dependency dasar sudah saya instal sendiri.

Tugas:

1. Periksa project.
2. Periksa package.json.
3. Buat struktur folder.
4. Setup global CSS.
5. Buat design tokens.
6. Buat layout.
7. Buat sidebar.
8. Buat header.
9. Buat mobile navigation.
10. Buat reusable components.
11. Buat halaman login.
12. Buat dashboard awal.
13. Buat responsive layout.

Jangan hubungkan database dahulu.

## PHASE 03 — DATABASE & SUPABASE

Prasyarat:
Project Supabase sudah saya buat dan konfigurasi manual sudah disiapkan.

Tugas:

1. Integrasi Supabase.
2. Buat database migrations.
3. Buat seluruh tabel.
4. Buat relasi.
5. Buat constraint.
6. Buat indexes.
7. Buat RLS.
8. Buat seed development.
9. Buat ERD.
10. Uji database.
11. Dokumentasikan schema.

Jangan memasukkan secret ke client-side.

## PHASE 04 — AUTHENTICATION & RBAC

Tugas:

1. Integrasikan Supabase Auth.
2. Login.
3. Logout.
4. Session handling.
5. Protected routes.
6. Role management.
7. Server-side authorization.
8. RLS testing.
9. Profile management.
10. Error handling.

## PHASE 05 — DASHBOARD & EMPLOYEE MANAGEMENT

Tugas:

1. Dashboard Super Admin.
2. Dashboard Admin.
3. Dashboard Employee.
4. Statistik database.
5. Employee listing.
6. Employee CRUD.
7. Employee detail.
8. Employee activation/deactivation.
9. Account linking.
10. Audit log.

## PHASE 06 — SALARY & DEDUCTION MANAGEMENT

Tugas:

1. Salary settings.
2. Gaji pokok.
3. Insentif harian.
4. Pengaturan nominal oleh Super Admin.
5. Pengaturan massal.
6. Pengaturan individual.
7. Riwayat pengaturan.
8. Effective date.
9. Denda keterlambatan.
10. Deduction management.
11. Kategori potongan.
12. Keterangan potongan.
13. Riwayat potongan.
14. Validasi nominal.
15. Unit testing.

## PHASE 07 — ATTENDANCE SESSION MANAGEMENT

Tugas:

1. Buat sesi absensi.
2. Edit sesi.
3. Buka sesi.
4. Tutup sesi.
5. Batalkan sesi.
6. Pengaturan jadwal.
7. Pengaturan batas keterlambatan.
8. Status sesi.
9. Validasi waktu.
10. Audit log.

## PHASE 08 — DYNAMIC QR CODE

Tugas:

1. Base45 encoder.
2. Base45 decoder.
3. HMAC-SHA256.
4. QR generator.
5. Refresh setiap 5 detik.
6. Token validation.
7. Time step validation.
8. Expiration.
9. Anti-duplicate.
10. Anti-replay.
11. Rate limiting.
12. Security testing.

## PHASE 09 — ATTENDANCE & SCANNER

Tugas:

1. QR scanner.
2. Camera access.
3. Check-in.
4. Check-out.
5. Server-side timestamp.
6. Attendance validation.
7. Late calculation.
8. Attendance status.
9. Attendance recap.
10. Attendance filters.
11. Attendance correction.
12. Correction history.
13. Audit log.

## PHASE 10 — PAYROLL MANAGEMENT

Tugas:

1. Payroll period.
2. Payroll draft.
3. Attendance aggregation.
4. Salary settings snapshot.
5. Incentive calculation.
6. Late penalty calculation.
7. Manual deductions.
8. Deduction details.
9. Payroll details.
10. Payroll review.
11. Payroll publication.
12. Payroll revision.
13. Snapshot.
14. Duplicate protection.
15. Unit testing.

Jangan melanjutkan perhitungan final sebelum kebijakan bisnis dikonfirmasi.

## PHASE 11 — PDF & REPORTING

Tugas:

1. Slip gaji PDF.
2. Attendance report PDF.
3. Late report PDF.
4. Payroll report PDF.
5. Employee-specific document access.
6. Published-only payslips.
7. PDF styling.
8. PDF testing.

## PHASE 12 — FINAL TESTING & SECURITY

Uji:

- Authentication.
- Authorization.
- Employee CRUD.
- Salary management.
- Deduction management.
- Attendance session.
- QR generation.
- QR validation.
- Check-in.
- Check-out.
- Attendance recap.
- Attendance correction.
- Payroll calculation.
- Payroll publication.
- PDF generation.
- RLS.
- Responsive layout.
- Security.
- Performance.

Perbaiki bug yang ditemukan.

Jangan menyatakan production-ready jika terdapat masalah kritis.

## PHASE 13 — PRODUCTION DEPLOYMENT

Prasyarat:
Saya menyiapkan GitHub, Supabase, dan Vercel sendiri.

Tugas:

1. Production readiness check.
2. Environment validation.
3. Build validation.
4. Lint.
5. TypeScript check.
6. Security check.
7. Supabase production setup guide.
8. GitHub setup guide.
9. Vercel deployment guide.
10. Backup guide.
11. User documentation.
12. Final report.

Saya yang menjalankan deployment dan konfigurasi akun secara manual.

---

# 13. TESTING STRATEGY

Lakukan testing setiap phase.

## Functional Testing

Pastikan:

- Setiap role memiliki akses sesuai ketentuan.
- CRUD berjalan.
- QR validasi berjalan.
- Absensi tidak duplikat.
- Keterlambatan dihitung benar.
- Insentif dihitung benar.
- Potongan memiliki keterangan.
- Payroll konsisten.
- Slip gaji sesuai data.
- PDF hanya dapat diakses pihak yang berwenang.

## Security Testing

Uji:

- Unauthorized access.
- Privilege escalation.
- Manipulasi employee_id.
- Manipulasi nominal.
- Manipulasi timestamp.
- QR expired.
- QR invalid.
- Duplicate attendance.
- Replay attempts.
- RLS bypass attempts.
- Secret exposure.
- Cross-user data access.

## Responsive Testing

Uji:

- Desktop.
- Tablet.
- Mobile.

## Payroll Testing

Uji perhitungan menggunakan beberapa skenario:

- Karyawan hadir penuh.
- Karyawan terlambat.
- Karyawan izin.
- Karyawan sakit.
- Karyawan tidak hadir.
- Karyawan memiliki kasbon.
- Karyawan memiliki beberapa potongan.
- Perubahan insentif pada periode berbeda.
- Revisi payroll.

---

# 14. DOCUMENTATION REQUIREMENTS

Dokumentasikan project:

- README.md
- PROJECT_REQUIREMENTS.md
- SYSTEM_ARCHITECTURE.md
- DATABASE_DESIGN.md
- DATABASE_RELATIONSHIP.md
- DATABASE_RLS.md
- INSTALLATION_GUIDE.md
- ENVIRONMENT_SETUP.md
- USER_GUIDE.md
- TESTING_REPORT.md
- SECURITY_CHECKLIST.md
- DEPLOYMENT_GUIDE.md

Jangan menyimpan secret di dokumentasi.

---

# 15. PHASE COMPLETION REPORT

Setiap selesai phase, gunakan format:

## Phase [Number] — [Name]

### 1. Objective

Tujuan pekerjaan.

### 2. Completed Tasks

Daftar pekerjaan yang diselesaikan.

### 3. Files Created or Modified

Nama file dan fungsi.

### 4. Dependencies

Package yang dibutuhkan dan perintah instalasi manual.

### 5. Configuration

Konfigurasi yang harus saya lakukan.

### 6. Testing

Hasil pengujian.

### 7. Issues

Masalah yang ditemukan.

### 8. Status

- Completed.
- Partially Completed.
- Blocked.

### 9. Next Phase

Rencana berikutnya.

Setelah laporan diberikan, tunggu persetujuan saya.

---

# 16. FINAL PROJECT ACCEPTANCE CRITERIA

Aplikasi dinyatakan selesai apabila:

1. Pengguna dapat login sesuai role.
2. Setiap role memiliki hak akses yang benar.
3. Super Admin dapat mengelola karyawan.
4. Super Admin dapat menentukan nominal insentif harian.
5. Sistem menyimpan histori perubahan insentif.
6. QR Code berubah setiap 5 detik.
7. QR Code divalidasi di server.
8. Karyawan dapat melakukan check-in dan check-out.
9. Sistem menghitung keterlambatan.
10. Admin dapat melakukan koreksi absensi dengan alasan.
11. Potongan gaji memiliki keterangan lengkap.
12. Sistem menghitung payroll secara otomatis.
13. Payroll menyimpan snapshot.
14. Slip gaji menampilkan seluruh komponen penghasilan dan potongan.
15. Karyawan hanya dapat mengakses slip gaji sendiri.
16. Laporan dapat diunduh dalam bentuk PDF.
17. RLS dan security testing berhasil.
18. Tampilan responsif.
19. Dokumentasi tersedia.
20. Production build berhasil.

---

# 17. INITIAL EXECUTION INSTRUCTION

Saya akan membuat project Next.js secara manual terlebih dahulu.

Setelah project selesai dibuat dan dibuka di Google Antigravity:

1. Baca file GEMINI.md secara menyeluruh.
2. Pahami seluruh kebutuhan bisnis.
3. Periksa struktur project yang tersedia.
4. Jangan menjalankan instalasi.
5. Jangan mengubah environment.
6. Jangan membuat semua fitur sekaligus.
7. Mulai PHASE 01 — PROJECT PLANNING & ARCHITECTURE.
8. Buat dokumentasi perencanaan.
9. Buat ERD.
10. Tampilkan pertanyaan bisnis yang belum terjawab.
11. Laporkan hasil pekerjaan.
12. Tunggu persetujuan saya.

Jangan langsung melanjutkan ke PHASE 02.

**THE FINAL GOAL:**

Membangun Cireng Favorit Attendance System sebagai aplikasi manajemen karyawan berbasis web yang aman, responsif, terintegrasi, dan siap digunakan oleh UMKM Cireng Favorit.

Aplikasi harus memiliki:

- Employee management.
- Dynamic QR attendance.
- Automatic attendance recap.
- Super Admin-controlled daily incentives.
- Transparent deduction management.
- Automated payroll.
- Individual payslips.
- PDF reporting.
- Secure role-based access.
- Complete audit trail.

Ikuti seluruh instruksi dalam dokumen ini secara konsisten.
