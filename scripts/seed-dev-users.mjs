/**
 * Script Seeding Akun Development (Super Admin, Admin, Employee)
 * KHUSUS LINGKUNGAN DEVELOPMENT — Jangan digunakan di production.
 *
 * Tidak ada password atau secret yang disimpan di source code.
 * Penggunaan (PowerShell):
 *   node --env-file=.env scripts/seed-dev-users.mjs
 */

import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "❌ NEXT_PUBLIC_SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum terbaca. Jalankan dengan: node --env-file=.env scripts/seed-dev-users.mjs"
  );
  process.exit(1);
}

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const DEV_ACCOUNTS = [
  {
    email: "owner.cireng@example.com",
    fullName: "Pemilik Cireng Favorit",
    role: "super_admin",
    linkEmployeeCode: null,
  },
  {
    email: "admin.cireng@example.com",
    fullName: "Admin Operasional",
    role: "admin",
    linkEmployeeCode: null,
  },
  {
    email: "karyawan.cireng@example.com",
    fullName: "Budi Santoso",
    role: "employee",
    linkEmployeeCode: "CF-001",
  },
];

async function resolvePassword() {
  const argPass = process.argv
    .find((arg) => arg.startsWith("--password="))
    ?.slice("--password=".length);
  if (argPass && argPass.length >= 8) {
    return argPass;
  }

  if (process.env.DEV_SEED_PASSWORD && process.env.DEV_SEED_PASSWORD.length >= 8) {
    return process.env.DEV_SEED_PASSWORD;
  }

  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question(
      "Masukkan password sementara untuk 3 akun dummy development (minimal 8 karakter): "
    );
    const trimmed = answer.trim();
    if (trimmed.length < 8) {
      throw new Error("Password minimal 8 karakter.");
    }
    return trimmed;
  } finally {
    rl.close();
  }
}

async function findUserByEmail(email) {
  let page = 1;
  while (true) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (error) throw error;
    const match = data.users.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    );
    if (match) return match;
    if (data.users.length < 100) return null;
    page += 1;
  }
}

async function ensureEmployeeForLink(code, fullName, userId) {
  const { data: existing } = await adminClient
    .from("employees")
    .select("id, profile_id")
    .eq("employee_code", code)
    .maybeSingle();

  if (!existing) {
    const { error: insertErr } = await adminClient.from("employees").insert({
      employee_code: code,
      full_name: fullName,
      position: "Kepala Produksi",
      join_date: "2025-01-10",
      employment_status: "active",
      profile_id: userId,
    });
    if (insertErr) throw insertErr;
    return;
  }

  if (existing.profile_id !== userId) {
    const { error: updateErr } = await adminClient
      .from("employees")
      .update({ profile_id: userId })
      .eq("id", existing.id);
    if (updateErr) throw updateErr;
  }
}

async function main() {
  const password = await resolvePassword();
  console.log("\n⏳ Membuat / menyinkronkan akun dummy development di Supabase...\n");

  for (const account of DEV_ACCOUNTS) {
    let user = await findUserByEmail(account.email);

    if (!user) {
      const { data, error } = await adminClient.auth.admin.createUser({
        email: account.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: account.fullName },
        app_metadata: { role: account.role },
      });
      if (error || !data.user) {
        throw new Error(`Gagal membuat ${account.email}: ${error?.message}`);
      }
      user = data.user;
      console.log(`✅ Akun dibuat: ${account.email} (${account.role})`);
    } else {
      const { error } = await adminClient.auth.admin.updateUserById(user.id, {
        password,
        email_confirm: true,
        user_metadata: { full_name: account.fullName },
        app_metadata: { role: account.role },
      });
      if (error) {
        throw new Error(`Gagal memperbarui ${account.email}: ${error.message}`);
      }
      console.log(`🔄 Akun diperbarui: ${account.email} (${account.role})`);
    }

    const { error: profileErr } = await adminClient.from("profiles").upsert(
      {
        id: user.id,
        full_name: account.fullName,
        email: account.email,
        role: account.role,
        is_active: true,
      },
      { onConflict: "id" }
    );

    if (profileErr) {
      throw new Error(
        `Gagal menyimpan profile ${account.email}: ${profileErr.message}`
      );
    }

    if (account.linkEmployeeCode) {
      await ensureEmployeeForLink(
        account.linkEmployeeCode,
        account.fullName,
        user.id
      );
      console.log(
        `   ↳ Terhubung ke karyawan ${account.linkEmployeeCode} (${account.fullName})`
      );
    }
  }

  console.log("\n🎉 Selesai! Anda bisa login di http://localhost:3000/login dengan:");
  for (const account of DEV_ACCOUNTS) {
    console.log(`   - [${account.role}] ${account.email}`);
  }
  console.log("   Password sesuai yang baru saja Anda masukkan.\n");
}

main().catch((err) => {
  console.error("\n❌ Gagal menjalankan seed akun dummy:", err.message ?? err);
  process.exit(1);
});
