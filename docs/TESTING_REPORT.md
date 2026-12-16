# TESTING REPORT — CIRENG FAVORIT ATTENDANCE SYSTEM

**Versi Dokumen:** 1.0  
**Tanggal Pengujian:** 16 Desember 2026  

---

## 1. Ringkasan Hasil Pengujian Otomatis

| Jenis Pengujian | Perintah / Target | Hasil | Cakupan |
| :--- | :--- | :--- | :--- |
| **Unit & Security Tests** | `node --test tests/*.test.ts` | **39 / 39 Lulus** (13 suite) | Salary effective dates, denda keterlambatan, deduction guard, session state machine & WIB timezone, Base45 RFC 9285, HMAC-SHA256 & expiration, rate limiter, late calculator, payroll engine (harian & bulanan), generasi buffer PDF. |
| **TypeScript Strict Check** | `npx tsc --noEmit` | **0 Error** | Seluruh file `.ts` dan `.tsx` di `src/` dan `tests/`. |
| **ESLint** | `npm run lint` | **0 Error, 0 Warning** | Seluruh codebase Next.js & React 19 hooks rules. |
| **Production Build** | `npm run build` | **Berhasil** (47 rute) | Kompilasi Turbopack, static/partial-prerender pages, dan seluruh dynamic API routes. |
| **Live RLS Anonim** | `node --env-file=.env scripts/verify-rls.mjs` | **9 / 9 Tabel Terproteksi** | `profiles`, `employees`, `salary_settings`, `attendance_sessions`, `attendance_records`, `deduction_entries`, `payrolls`, `payroll_details`, `audit_logs`. |

---

## 2. Rincian Suite Unit Test (`tests/`)

1. **[salary-deduction.test.ts](../tests/salary-deduction.test.ts)** (15 tests):
   - Transisi `effective_from`/`effective_until` dan penutupan otomatis histori open-ended sebelumnya.
   - Penolakan tumpang tindih tanggal efektif & validasi nominal non-negatif.
   - Perhitungan denda keterlambatan presisi integer sen.
   - Validasi potongan (`amount > 0`, kategori & keterangan wajib, `voidReason` wajib, larangan edit/void status `applied`/`void`).
2. **[attendance-sessions.test.ts](../tests/attendance-sessions.test.ts)** (8 tests):
   - Konversi tanggal + jam WIB (`+07:00`) dan ekstraksi balik.
   - Validasi urutan `startTime < endTime` dan `checkInDeadline` di antara keduanya.
   - State machine status sesi (`scheduled`, `open`, `closed`, `cancelled`).
3. **[qr-security.test.ts](../tests/qr-security.test.ts)** (8 tests):
   - Round-trip Base45 encoder/decoder serta penolakan karakter ilegal & blok overflow.
   - Perhitungan `TIME_STEP = floor(unixTime / 5)`.
   - Verifikasi HMAC-SHA256, penolakan token kedaluwarsa, token dimodifikasi, dan secret salah.
   - Rate limiter kuota & reset jendela waktu.
4. **[attendance-recap.test.ts](../tests/attendance-recap.test.ts)** (4 tests):
   - Perhitungan `late_minutes` dan status `present` vs `late`.
   - Rentang tanggal rekap harian, mingguan (Senin–Minggu), dan bulanan.
   - Validasi koreksi absensi (alasan wajib, urutan check-in/check-out).
5. **[payroll-engine.test.ts](../tests/payroll-engine.test.ts)** (2 tests):
   - Model harian UMKM (gaji harian + insentif harian bervariasi + bonus + tambahan - denda & kasbon, sakit/alpa = Rp0 dengan keterangan).
   - Model gaji pokok bulanan tetap sesuai contoh PRD 6.4.
6. **[pdf-reports.test.ts](../tests/pdf-reports.test.ts)** (2 tests):
   - Verifikasi generasi buffer `%PDF-` valid untuk Slip Gaji, Rekap Absensi, Laporan Keterlambatan, dan Laporan Payroll.

---

## 3. Verifikasi Integrasi Browser & Database Manual (Catatan Operasional)

- Pastikan migrasi terbaru [0019_daily_earnings.sql](../supabase/migrations/0019_daily_earnings.sql) sudah dijalankan di **Supabase SQL Editor** sebelum menguji input insentif harian bervariasi dan pembuatan draft payroll di browser.
- Pengujian alur UI end-to-end di browser (login 3 role, kamera scan QR di perangkat mobile, dan unduh PDF) siap diuji langsung pada `npm run dev` atau deployment staging Vercel.
