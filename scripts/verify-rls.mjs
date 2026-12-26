/**
 * Script Pengujian RLS & RBAC (dijalankan manual oleh developer setelah .env & migrations siap).
 * Penggunaan:
 *   node --env-file=.env scripts/verify-rls.mjs
 *   node --env-file=.env scripts/verify-rls.mjs --test-auth --password=password123
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.error(
    "❌ NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY belum diatur."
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
    "payroll_items",
    "audit_logs",
    "daily_earnings",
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

async function runAuthenticatedChecks(password) {
  console.log("\n🔍 Menguji akses terautentikasi & anti-rekursi RLS payroll...");

  const accounts = [
    { email: "owner.cireng@example.com", role: "super_admin" },
    { email: "admin.cireng@example.com", role: "admin" },
    { email: "karyawan.cireng@example.com", role: "employee" },
  ];

  for (const acc of accounts) {
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error: signInErr } = await client.auth.signInWithPassword({
      email: acc.email,
      password,
    });

    if (signInErr) {
      console.error(`  ❌ Login ${acc.role} gagal: ${signInErr.message}`);
      process.exitCode = 1;
      continue;
    }

    for (const table of ["payrolls", "payroll_details", "payroll_items"]) {
      const { error } = await client.from(table).select("id").limit(5);
      if (error) {
        console.error(`  ❌ [${acc.role}] ${table}: ${error.message}`);
        process.exitCode = 1;
      } else {
        console.log(`  ✅ [${acc.role}] ${table}: query OK (tanpa rekursi)`);
      }
    }

    // Pastikan employee tidak bisa membaca audit_logs
    if (acc.role === "employee") {
      const { data: auditRows, error: auditErr } = await client
        .from("audit_logs")
        .select("id")
        .limit(5);
      if (!auditErr && auditRows && auditRows.length > 0) {
        console.error("  ❌ [employee] audit_logs BOCOR!");
        process.exitCode = 1;
      } else {
        console.log("  ✅ [employee] audit_logs: terisolasi");
      }
    }
  }
}

async function main() {
  await runUnauthenticatedChecks();

  if (process.argv.includes("--test-auth")) {
    const argPass = process.argv
      .find((a) => a.startsWith("--password="))
      ?.slice("--password=".length);
    const password = argPass ?? process.env.DEV_SEED_PASSWORD;
    if (!password) {
      console.error(
        "\n❌ Sertakan --password=... atau DEV_SEED_PASSWORD untuk pengujian terautentikasi."
      );
      process.exit(1);
    }
    await runAuthenticatedChecks(password);
  }
}

main().catch((err) => {
  console.error("Gagal menjalankan pengujian RLS:", err);
  process.exit(1);
});
