# SYSTEM ARCHITECTURE — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal:** 10 Desember 2026  
**Target Platform:** Next.js `16.5.1` (App Router) + React `19.3.1` + Tailwind CSS v4 (`@tailwindcss/turbopack` `4.3.3`) + Supabase + Vercel

---

## 1. Arsitektur Sistem Tingkat Tinggi

Aplikasi mengadopsi **Layered Monolith Architecture** di atas Next.js App Router yang memisahkan Presentation Layer, Application/Service Layer, Validation & Security Layer, dan Data Layer (Supabase PostgreSQL).

```mermaid
flowchart TB
    subgraph Client["Client Layer (Browser / Mobile PWA-Ready)"]
        UI["Next.js Client & Server Components<br/>Tailwind CSS v4 + Lucide Icons"]
        Scanner["QR Camera Scanner<br/>(html5-qrcode)"]
        QRView["Dynamic QR Display<br/>(Refresh 5 Detik)"]
    end

    subgraph Edge["Next.js Request Boundary (Server)"]
        Proxy["src/proxy.ts<br/>(Next.js 16 Request Proxy:<br/>Session Refresh & Route Guard)"]
        RSC["Server Components<br/>(Role Dashboard & Initial Data)"]
        Actions["Server Actions & Route Handlers<br/>(/api/qr/*, /api/attendance/*,<br/>/api/payroll/*, /api/reports/*)"]
    end

    subgraph Core["Domain & Security Services (Server-Only)"]
        AuthSvc["Auth & RBAC Guard<br/>(Supabase User + Profile Role)"]
        QRSvc["QR Security Service<br/>(Base45 + HMAC-SHA256 + Time-Step)"]
        AttSvc["Attendance & Late Engine"]
        PaySvc["Payroll Calculation Engine<br/>(Snapshot & Numeric Precision)"]
        PDFSvc["PDF Generator Service<br/>(Slip Gaji & Laporan)"]
    end

    subgraph Data["Supabase Platform"]
        SupaAuth["Supabase Auth<br/>(auth.users)"]
        PG["PostgreSQL Database<br/>(Tables, Constraints, Indexes, RPC, RLS)"]
    end

    UI --> Proxy
    Scanner --> Actions
    QRView --> Actions
    Proxy --> RSC
    Proxy --> Actions
    RSC --> AuthSvc
    Actions --> AuthSvc
    AuthSvc --> SupaAuth
    AuthSvc --> PG
    Actions --> QRSvc
    Actions --> AttSvc
    Actions --> PaySvc
    Actions --> PDFSvc
    AttSvc --> PG
    PaySvc --> PG
    PDFSvc --> PG
```

### Catatan Teknis Khusus Next.js `16.5.1` (Hasil Inspeksi Proyek)
1. **`src/proxy.ts` menggantikan `middleware.ts`:** Pada Next.js 16, konvensi `middleware.ts` berstatus *deprecated* dan digantikan oleh `src/proxy.ts` dengan export fungsi `proxy(request: NextRequest)`. File ini dipakai untuk me-refresh session Supabase SSR dan melakukan redirect awal rute terproteksi, **bukan** sebagai satu-satunya lapis otorisasi (otorisasi final tetap di Server Components / Route Handlers / Server Actions + PostgreSQL RLS).
2. **`cacheComponents: true` di `next.config.ts`:** Karena konfigurasi proyek mengaktifkan `cacheComponents` dan `partialPrefetching`, halaman terautentikasi yang membaca `cookies()` / `headers()` serta data pengguna wajib dibungkus `<Suspense>` atau dievaluasi pada dynamic request boundary, dan **dilarang keras** memakai `"use cache"` untuk data spesifik pengguna/karyawan agar tidak terjadi kebocoran data antar sesi.
3. **Tailwind CSS v4:** Menggunakan `@import "tailwindcss";` dan `@theme inline` pada `src/app/globals.css` dengan loader `@tailwindcss/turbopack` (tanpa file `tailwind.config.js` klasik).

---

## 2. Alur Aplikasi Utama (Application Flows)

### 2.1 Alur Autentikasi & RBAC Routing
```mermaid
sequenceDiagram
    actor U as Pengguna
    participant P as src/proxy.ts
    participant L as /login & Auth Action
    participant SA as Supabase Auth
    participant DB as PostgreSQL (profiles)

    U->>P: Akses rute terproteksi (/super-admin, /admin, /employee)
    P->>SA: Cek session cookie (@supabase/ssr)
    alt Belum login
        P-->>U: Redirect ke /login
    else Sudah login
        P->>DB: Baca role & is_active (atau diteruskan ke Server Guard)
        alt is_active = false
            P-->>U: Logout & tampilkan pesan akun nonaktif
        else Role tidak sesuai rute
            P-->>U: Redirect ke dashboard sesuai role masing-masing
        else Valid
            P-->>U: Izinkan akses halaman
        end
    end
```

### 2.2 Alur Dynamic QR Code & Absensi (Check-in / Check-out)
```mermaid
sequenceDiagram
    actor A as Admin / Super Admin
    actor E as Employee
    participant QRDisplay as QR Display Page
    participant API as Next.js Route Handler
    participant QRSvc as QR Security (Base45 + HMAC)
    participant DB as PostgreSQL (RPC + RLS)

    Note over A,QRDisplay: Generasi QR Setiap 5 Detik (Sesi = open)
    loop Setiap 5 detik
        QRDisplay->>API: GET /api/qr/token?sessionId=...
        API->>API: Cek role (super_admin/admin) & status sesi = open
        API->>QRSvc: timeStep = floor(unixNow / 5)<br/>sig = HMAC_SHA256(sessionId|timeStep)<br/>token = Base45(sessionId|timeStep|sig)
        API-->>QRDisplay: { token, expiresAt, serverTime }
    end

    Note over E,DB: Validasi Scan QR oleh Employee
    E->>API: POST /api/attendance/scan { token, action }
    API->>API: Cek Auth (ambil employee_id dari profile login, BUKAN request)
    API->>API: Cek Rate Limit (per user / IP)
    API->>QRSvc: Decode Base45 & Verifikasi HMAC (timingSafeEqual)
    QRSvc-->>API: { sessionId, timeStep } atau INVALID
    API->>API: Validasi abs(currentTimeStep - timeStep) <= toleranceSteps
    API->>DB: RPC process_qr_attendance(employee_id, session_id, time_step, server_now)
    DB->>DB: Cek sesi open, karyawan active, anti-replay & anti-duplicate
    DB->>DB: Hitung late_minutes, upsert attendance_records & insert attendance_events
    DB-->>API: Hasil absensi (status, check_in_at / check_out_at, late_minutes)
    API-->>E: Tampilkan konfirmasi sukses & waktu server
```

### 2.3 Alur Penggajian (Payroll Lifecycle)
```mermaid
flowchart LR
    D["1. Draft<br/>- Agregasi attendance_records<br/>- Ambil salary_settings efektif<br/>- Himpun deduction_entries (pending)<br/>- Hitung Gaji Pokok + Insentif - Potongan"]
    R["2. Reviewed<br/>- Verifikasi detail per karyawan<br/>- Cek item earning & deduction<br/>- Validasi alasan potongan"]
    P["3. Published<br/>- Transaksi atomik:<br/>  * Simpan calculation_snapshot (JSONB)<br/>  * Update deduction_entries -> applied<br/>  * Lock dari edit langsung<br/>- Slip gaji tampil ke Employee"]
    V["4. Revised<br/>- Hanya melalui alur revisi resmi<br/>- Catat payroll_revisions & audit_logs<br/>- Jaga jejak histori lama"]

    D --> R --> P --> V
```

---

## 3. Struktur Folder Proyek

Mengacu pada Bagian 10 `GEMINI.md` dan konvensi Next.js `16.5.1` (`src/`):

```text
cireng-favorit/
├── docs/                               # Dokumentasi perencanaan, arsitektur, DB, panduan
├── supabase/
│   ├── migrations/                     # SQL migrations berurutan (0001..0015+)
│   └── seed.sql                        # Data seed development (tanpa password/secret asli)
├── src/
│   ├── proxy.ts                        # Next.js 16 Request Proxy (session refresh & route guard)
│   ├── app/
│   │   ├── globals.css                 # Tailwind v4 + design tokens (@theme inline)
│   │   ├── layout.tsx                  # Root layout & metadata
│   │   ├── page.tsx                    # Root redirect sesuai status login & role
│   │   ├── (auth)/
│   │   │   └── login/page.tsx          # Halaman login publik
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx              # App shell (Sidebar, Header, Mobile Nav)
│   │   │   ├── super-admin/            # Halaman khusus Super Admin (users, salary, audit-logs, dll.)
│   │   │   ├── admin/                  # Halaman operasional Admin
│   │   │   └── employee/               # Halaman pribadi Employee (scanner, my-attendance, my-payslips)
│   │   └── api/
│   │       ├── auth/                   # Callback / session endpoints
│   │       ├── qr/                     # GET token QR dinamis (server-only HMAC)
│   │       ├── attendance/             # POST scan QR, koreksi, rekap
│   │       ├── payroll/                # Kalkulasi, review, publish, revisi
│   │       └── reports/                # Endpoint PDF streaming dengan cek otorisasi
│   ├── components/
│   │   ├── ui/                         # Button, Input, Select, Textarea, Modal, Dialog, Badge, Card, Table, Pagination, Dropdown, Toast, Skeleton, EmptyState, ErrorState, ConfirmDialog, DatePicker
│   │   ├── layout/                     # Sidebar, Header, MobileNav, RoleBadge
│   │   ├── dashboard/                  # StatCard, Charts, ActivityFeed
│   │   ├── attendance/                 # QRDisplayCard, QRScannerView, AttendanceTable
│   │   ├── payroll/                    # PayrollSummaryCard, PayslipPreview
│   │   └── employees/                  # EmployeeForm, EmployeeStatusBadge
│   ├── features/                       # Domain modules (server actions & UI orchestrators)
│   │   ├── auth/
│   │   ├── employees/
│   │   ├── salary/
│   │   ├── attendance/
│   │   ├── deductions/
│   │   ├── payroll/
│   │   └── reports/
│   ├── lib/
│   │   ├── supabase/                   # client.ts (browser), server.ts (RSC/Actions), admin.ts (server-only service role jika diperlukan)
│   │   ├── auth/                       # getCurrentUserWithRole, requireRole, permission guards
│   │   ├── security/                   # rate-limiter, audit-logger, csrf/origin helpers
│   │   ├── qr/                         # base45 encoder/decoder, hmac signer/verifier, token validator
│   │   ├── pdf/                        # Template & generator PDF (slip gaji, rekap, laporan)
│   │   └── utils/                      # Format IDR, tanggal Indonesia, perhitungan waktu
│   ├── services/                       # Data-access & business transaction wrappers
│   ├── schemas/                        # Zod validation schemas untuk seluruh input form & API
│   ├── types/                          # Database types (generated Supabase types) & domain interfaces
│   └── hooks/                          # Custom React hooks (useToast, useQRCountdown, dll.)
└── tests/                              # Unit & integration tests (QR, payroll math, RBAC/RLS)
```

---

## 4. Rencana Dependency (Dependency Plan)

> **Catatan Aturan Instalasi:** Tidak ada package yang diinstal pada Phase 01. Seluruh perintah instalasi akan diajukan bertahap sesuai kebutuhan phase untuk Anda jalankan secara manual.

| Phase | Package | Kegunaan | Catatan Kompatibilitas |
| :--- | :--- | :--- | :--- |
| **Phase 02** | `lucide-react` | Ikon UI konsisten (minimalis & ringan) | Kompatibel dengan React 19 |
| **Phase 02** | `zod` | Validasi schema input client & server-side | TypeScript-first |
| **Phase 03** | `@supabase/supabase-js` | SDK resmi Supabase PostgreSQL & Auth | Stabil |
| **Phase 03** | `@supabase/ssr` | Manajemen cookie session aman untuk Next.js App Router & Proxy | Pengganti `@supabase/auth-helpers-nextjs` |
| **Phase 05** | `recharts` *(atau alternatif ringan React 19)* | Grafik kehadiran dan keterlambatan di dashboard | Akan diverifikasi kompatibilitas React 19 sebelum Phase 05 |
| **Phase 08** | `qrcode` + `@types/qrcode` | Merender string Base45 menjadi QR Code (SVG/Canvas) di tampilan sesi | Ringan, berjalan di client/server |
| **Phase 08** | *(Base45 & HMAC)* | Base45 diimplementasikan secara deterministik + `node:crypto` bawaan Node.js (`createHmac`, `timingSafeEqual`) | Nol risiko dependency eksternal yang tidak terawat untuk kriptografi inti |
| **Phase 09** | `html5-qrcode` | Akses kamera & pemindaian QR Code di browser desktop maupun mobile | Mendukung Android/iOS browser modern (HTTPS) |
| **Phase 11** | `@react-pdf/renderer` *(atau `pdfkit`)* | Pembuatan PDF profesional server-side (Slip Gaji, Rekap Absensi, Laporan Payroll) | Dievaluasi kompatibilitas Next.js 16 Server Route sebelum Phase 11 |
| **Testing** | `vitest` | Unit test logika Base45, HMAC, time-step, denda keterlambatan, dan formula payroll | Cepat dan native TypeScript |

---

## 5. Arsitektur Keamanan (Security Architecture)

### 5.1 Pertahanan Berlapis (*Defense in Depth*)
1. **Transport & Session:** Supabase Auth dengan cookie `HttpOnly`/`Secure`/`SameSite` via `@supabase/ssr`. Tidak ada password disimpan di `profiles`.
2. **Server-Side Authorization:** Setiap Server Action, Route Handler, dan Server Component memanggil helper `requireRole([...])` yang membaca user dari `supabase.auth.getUser()` (verifikasi token ke server Auth, bukan hanya `getSession()`) lalu memverifikasi `profiles.role` dan `profiles.is_active`.
3. **Database RLS:** Seluruh tabel operasional mengaktifkan Row Level Security. Meskipun terjadi bug di API Next.js, PostgreSQL tetap menolak akses lintas-karyawan atau eskalasi role.
4. **Pemisahan Kunci:**
   - `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publik, dibatasi RLS).
   - `SUPABASE_SERVICE_ROLE_KEY` hanya untuk operasi admin server-side tertentu (mis. pembuatan akun oleh Super Admin di `/api/users`), **tidak pernah** diekspos ke browser atau file client.
   - `QR_HMAC_SECRET` khusus server untuk menandatangani dan memverifikasi payload QR.

### 5.2 Arsitektur Keamanan Dynamic QR Code
- **Format Payload:** `SESSION_ID|TIME_STEP|HMAC_SIGNATURE`
  - `SESSION_ID`: UUID sesi absensi yang sedang berstatus `open`.
  - `TIME_STEP`: `Math.floor(Date.now() / 1000 / 5)` (berubah setiap 5 detik).
  - `HMAC_SIGNATURE`: Output heksadesimal terpotong atau Base64url dari `HMAC-SHA256(QR_HMAC_SECRET, "${SESSION_ID}|${TIME_STEP}")` (menggunakan perbandingan `crypto.timingSafeEqual` untuk mencegah timing attack).
- **Encoding:** Payload di-encode ke **Base45** agar ringkas pada mode alfanumerik QR Code dan cepat dipindai kamera ponsel. Base45 adalah *encoding* (bukan enkripsi), sehingga integritas dijamin oleh HMAC-SHA256.
- **Validasi Server:**
  1. Cek autentikasi user & status `profiles.is_active` + `employees.employment_status = 'active'`.
  2. `employee_id` **selalu** diambil dari `profiles` milik user terautentikasi, tidak pernah dari body JSON request.
  3. Toleransi waktu dibatasi ketat (misal `±1` time-step = jendela efektif maksimal ~10–15 detik untuk kompensasi latensi jaringan) dan dapat dikonfigurasi via env.
  4. **Anti-Duplikasi:** `UNIQUE(employee_id, session_id)` pada `attendance_records` + pengecekan transaksi atomik mencegah check-in atau check-out ganda.
  5. **Anti-Replay:** Tabel `qr_token_nonces` (atau indeks unik `(employee_id, session_id, event_type, token_time_step)`) memastikan token pada `TIME_STEP` yang sama tidak bisa diputar ulang.
  6. **Rate Limiting:** Endpoint `/api/attendance/scan` dan `/api/auth/login` dibatasi frekuensinya per user/IP untuk mencegah brute-force token.
- **Keterbatasan yang Didokumentasikan:** Sesuai bagian 8.4 PRD, Dynamic QR berdurasi 5 detik secara signifikan menekan risiko *titip absen* via foto/screenshot jarak jauh, namun tidak dapat menjamin 100% jika foto dikirim dan dipindai ulang dalam jendela toleransi beberapa detik yang sama. Mitigasi tambahan (seperti validasi lokasi/IP jaringan lokal atau foto bukti bila diperlukan nanti) dapat ditambahkan pada pengembangan lanjutan.

### 5.3 Audit Trail & Integritas Keuangan
- Seluruh mutasi sensitif menulis log ke `audit_logs` (`user_id`, `action`, `entity_type`, `entity_id`, `old_values`, `new_values`, `description`, `ip_address`).
- `audit_logs` dan `attendance_events` bersifat *append-only* (tanpa kebijakan `UPDATE` / `DELETE` di RLS untuk Admin maupun Employee).
- Nominal uang menggunakan `NUMERIC(15,2)` di database dan aritmetika integer/decimal presisi (sen/rupiah bulat atau library/helper decimal) di server—dilarang menggunakan tipe floating-point biner untuk penjumlahan finansial yang rawan selisih pembulatan.
