# DEVELOPMENT ROADMAP — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal:** 10 Desember 2026  
**Metode:** Incremental Development (Phase 01 s.d. Phase 13 secara berurutan, *approval gate* setiap akhir phase)

---

## 1. Gambaran Umum Tahapan (Phase 01 – Phase 13)

```mermaid
flowchart LR
    P1["01. Planning &<br/>Architecture"] --> P2["02. Setup &<br/>UI Foundation"]
    P2 --> P3["03. Database &<br/>Supabase RLS"]
    P3 --> P4["04. Auth &<br/>RBAC"]
    P4 --> P5["05. Dashboard &<br/>Employees"]
    P5 --> P6["06. Salary &<br/>Deductions"]
    P6 --> P7["07. Attendance<br/>Sessions"]
    P7 --> P8["08. Dynamic QR<br/>Security"]
    P8 --> P9["09. Scanner,<br/>Recap & Koreksi"]
    P9 --> G{"Konfirmasi<br/>Kebijakan Bisnis"}
    G --> P10["10. Payroll<br/>Engine"]
    P10 --> P11["11. PDF &<br/>Reporting"]
    P11 --> P12["12. Final Test<br/>& Security"]
    P12 --> P13["13. Production<br/>Deployment"]
```

---

## 2. Rincian Roadmap per Phase

### Phase 01 — Project Planning & Architecture *(Saat Ini)*
- **Output:** `PROJECT_REQUIREMENTS.md`, `SYSTEM_ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `DATABASE_RELATIONSHIP.md`, `USE_CASES.md`, `DEVELOPMENT_ROADMAP.md`.
- **Gate:** Persetujuan arsitektur dan konfirmasi awal daftar pertanyaan bisnis.

### Phase 02 — Project Setup & UI Foundation
- **Prasyarat Manual User:** Instalasi `lucide-react` dan `zod` (perintah akan diberikan sebelum mulai coding Phase 02).
- **Lingkup:** Setup struktur folder `src/`, design tokens & palet warna di `src/app/globals.css`, reusable UI components (`Button`, `Input`, `Select`, `Textarea`, `Modal`, `Dialog`, `Badge`, `Card`, `Table`, `Pagination`, `Dropdown`, `Toast`, skeleton, empty/error state, `DatePicker`), App Shell (Sidebar, Header, Mobile Navigation), halaman `/login`, dan kerangka dashboard awal (tanpa koneksi DB).

### Phase 03 — Database & Supabase
- **Prasyarat Manual User:** Membuat project Supabase, menyiapkan `.env.local`, dan instalasi `@supabase/supabase-js` + `@supabase/ssr`.
- **Lingkup:** SQL migrations (12 tabel inti + tabel pendukung, constraints, indexes, helper functions, RLS), `supabase/seed.sql` (dev only tanpa secret), dan dokumentasi `DATABASE_RLS.md` + `ENVIRONMENT_SETUP.md`.

### Phase 04 — Authentication & RBAC
- **Lingkup:** Integrasi Supabase Auth SSR, login/logout, `src/proxy.ts` session refresh, `requireRole()` server guard, proteksi rute per role, manajemen user & linking akun oleh Super Admin, manajemen profil pribadi, serta pengujian isolasi RLS.

### Phase 05 — Dashboard & Employee Management
- **Prasyarat Manual User:** Instalasi library chart (mis. `recharts`, diverifikasi kompatibilitas React 19 terlebih dahulu).
- **Lingkup:** Statistik real dari database untuk Dashboard Super Admin, Admin, dan Employee; daftar karyawan (search, filter status, pagination); CRUD karyawan; aktivasi/nonaktifkan; account linking; dan pencatatan `audit_logs`.

### Phase 06 — Salary & Deduction Management
- **Prasyarat Manual User (Opsional):** Instalasi `vitest` jika unit test mulai dijalankan di phase ini.
- **Lingkup:** Pengaturan gaji pokok, insentif harian, dan denda keterlambatan per menit oleh Super Admin (massal & individual) dengan histori `effective_from`/`effective_until`; manajemen potongan (`late`, `absence`, `loan`, `other`) lengkap dengan keterangan wajib & proteksi potongan `applied`; unit test validasi nominal & tanggal efektif.

### Phase 07 — Attendance Session Management
- **Lingkup:** CRUD sesi absensi (`scheduled`, `open`, `closed`, `cancelled`), pengaturan `work_date`, `start_time`, `end_time`, `check_in_deadline`, validasi transisi status & waktu server, serta audit log.

### Phase 08 — Dynamic QR Code
- **Prasyarat Manual User:** Instalasi `qrcode` & `@types/qrcode`.
- **Lingkup:** Implementasi Base45 encoder/decoder, penandatanganan & verifikasi `HMAC-SHA256` server-side (`node:crypto`), tampilan QR refresh otomatis tiap 5 detik, validasi `TIME_STEP`, anti-duplicate, anti-replay (`qr_token_nonces`), rate limiting, dan security unit tests.

### Phase 09 — Attendance & Scanner
- **Prasyarat Manual User:** Instalasi `html5-qrcode`.
- **Lingkup:** Halaman scanner kamera mobile-friendly, check-in & check-out berbasis timestamp server, perhitungan `late_minutes`, status kehadiran (`present`, `late`, `absent`, `permission`, `sick`), rekap harian/mingguan/bulanan dengan filter, serta koreksi absensi wajib alasan (`attendance_adjustments`) + audit log.

### Phase 10 — Payroll Management
- **Gate Wajib:** Seluruh **10 Pertanyaan Bisnis Payroll** pada `PROJECT_REQUIREMENTS.md` harus sudah dikonfirmasi oleh Pemilik/Pengelola UMKM sebelum logika perhitungan final ditulis.
- **Lingkup:** Pembuatan periode payroll, proteksi duplikasi periode, agregasi absensi, pengambilan snapshot `salary_settings`, kalkulasi insentif, denda keterlambatan & potongan manual, alur `draft` → `reviewed` → `published` → `revised`, `calculation_snapshot` JSONB, dan unit test skenario payroll lengkap.

### Phase 11 — PDF & Reporting
- **Prasyarat Manual User:** Instalasi library PDF (`@react-pdf/renderer` atau `pdfkit`, dikonfirmasi sebelum implementasi).
- **Lingkup:** Generator PDF untuk Slip Gaji (khusus `published`), Rekap Absensi, Laporan Keterlambatan, dan Laporan Payroll; penegakan kontrol akses file PDF di server (Employee hanya dokumen pribadi).

### Phase 12 — Final Testing & Security
- **Lingkup:** Pengujian menyeluruh fungsional, keamanan (RLS bypass, privilege escalation, manipulasi `employee_id`/nominal/timestamp, QR expired/replay), responsivitas (Desktop/Tablet/Mobile), skenario payroll, perbaikan bug, serta penyusunan `TESTING_REPORT.md` & `SECURITY_CHECKLIST.md`.

### Phase 13 — Production Deployment
- **Prasyarat Manual User:** Setup GitHub repo, Supabase production project, Vercel project & environment variables.
- **Lingkup:** Validasi production build (`next build`), lint, TypeScript check (`tsc --noEmit`), audit keamanan akhir, serta penyusunan `README.md`, `INSTALLATION_GUIDE.md`, `USER_GUIDE.md`, dan `DEPLOYMENT_GUIDE.md`.

---

## 3. Checklist Persiapan Sebelum Memulai Phase 02

1. Review & setujui hasil dokumen **Phase 01**.
2. Konfirmasi daftar dependency awal Phase 02 (`lucide-react`, `zod`) saat saya berikan perintah instalasi manualnya nanti.
3. Opsional namun sangat membantu: mulai diskusikan jawaban atas **10 Pertanyaan Bisnis** di `PROJECT_REQUIREMENTS.md` agar jadwal kerja (`employee_schedules`) dan sesi absensi di Phase 07/09 sudah selaras sejak awal.
