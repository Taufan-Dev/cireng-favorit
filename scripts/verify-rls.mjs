/**
 * Script Pengujian RLS & RBAC Phase 04 (dijalankan manual oleh developer setelah .env.local & migrations siap).
 * Penggunaan:
 *   node --env-file=.env.local scripts/verify-rls.mjs
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.error(
    "❌ NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY belum diatur di .env.local."
  );
  process.exit(1);
}

const anonClient = createClient(url, anonKey);

async function runUnauthenticatedChecks() {
  console.log("🔍 Menguji isolasi akses anonim (tanpa login)...");

  const tables = [
    "profiles",
    "employees",
    "salary_settings",
    "attendance_sessions",
    "attendance_records",
    "deduction_entries",
    "payrolls",
    "payroll_details",
    "audit_logs",
  ];

  for (const table of tables) {
    const { data, error } = await anonClient.from(table).select("*").limit(5);
    if (error) {
      console.log(`  ✅ ${table}: ditolak (${error.message})`);
    } else if (!data || data.length === 0) {
      console.log(`  ✅ ${table}: 0 baris dikembalikan untuk anon`);
    } else {
      console.error(
        `  ❌ ${table}: BOCOR! Mengembalikan ${data.length} baris ke pengguna anonim!`
      );
      process.exitCode = 1;
    }
  }
}

runUnauthenticatedChecks().catch((err) => {
  console.error("Gagal menjalankan pengujian RLS:", err);
  process.exit(1);
});
