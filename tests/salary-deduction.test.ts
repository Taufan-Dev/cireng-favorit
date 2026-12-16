import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  calculateLatePenaltyAmount,
  canModifyDeduction,
  planSalarySettingTransition,
  subtractOneDay,
} from "../src/lib/salary/effective-dates.ts";
import {
  createBulkSalarySchema,
  createIndividualSalarySchema,
} from "../src/schemas/salary.ts";
import {
  createDeductionSchema,
  voidDeductionSchema,
} from "../src/schemas/deductions.ts";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Salary Effective Dates & Transitions", () => {
  it("mengurangi satu hari dengan benar pada batas bulan dan tahun", () => {
    assert.equal(subtractOneDay("2026-03-01"), "2026-02-28");
    assert.equal(subtractOneDay("2026-01-01"), "2025-12-31");
  });

  it("menutup otomatis pengaturan open-ended sebelumnya saat ada pengaturan baru lebih baru", () => {
    const plan = planSalarySettingTransition(
      [{ id: "old-1", effectiveFrom: "2026-01-01", effectiveUntil: null }],
      "2026-12-15",
      null
    );

    assert.equal(plan.ok, true);
    if (plan.ok) {
      assert.equal(plan.closePriorSettingId, "old-1");
      assert.equal(plan.closePriorUntil, "2026-12-14");
    }
  });

  it("menolak pengaturan baru jika effectiveFrom sama atau lebih awal dari open-ended aktif", () => {
    const sameDayPlan = planSalarySettingTransition(
      [{ id: "old-1", effectiveFrom: "2026-12-15", effectiveUntil: null }],
      "2026-12-15",
      null
    );
    assert.equal(sameDayPlan.ok, false);

    const earlierPlan = planSalarySettingTransition(
      [{ id: "old-1", effectiveFrom: "2026-12-15", effectiveUntil: null }],
      "2026-12-01",
      null
    );
    assert.equal(earlierPlan.ok, false);
  });

  it("menolak rentang tanggal yang bertabrakan dengan histori tertutup", () => {
    const conflict = planSalarySettingTransition(
      [
        {
          id: "hist-1",
          effectiveFrom: "2026-06-01",
          effectiveUntil: "2026-06-30",
        },
      ],
      "2026-06-15",
      "2026-07-15"
    );
    assert.equal(conflict.ok, false);
  });

  it("menolak jika effectiveUntil lebih awal dari effectiveFrom", () => {
    const invalid = planSalarySettingTransition(
      [],
      "2026-12-20",
      "2026-12-10"
    );
    assert.equal(invalid.ok, false);
  });
});

describe("Salary Schema & Late Penalty Precision", () => {
  it("menerima nominal gaji, insentif, dan denda yang valid (>= 0)", () => {
    const parsed = createIndividualSalarySchema.safeParse({
      employeeId: VALID_UUID,
      baseSalary: 1500000,
      dailyIncentive: 15000,
      latePenaltyPerMinute: 500,
      effectiveFrom: "2026-12-15",
      effectiveUntil: "",
      notes: "Penyesuaian akhir tahun",
    });
    assert.equal(parsed.success, true);
  });

  it("menolak nominal gaji atau insentif negatif", () => {
    const parsed = createIndividualSalarySchema.safeParse({
      employeeId: VALID_UUID,
      baseSalary: -1000,
      dailyIncentive: 15000,
      latePenaltyPerMinute: 500,
      effectiveFrom: "2026-12-15",
    });
    assert.equal(parsed.success, false);
  });

  it("mengharuskan minimal 1 karyawan untuk pengaturan massal", () => {
    const parsed = createBulkSalarySchema.safeParse({
      employeeIds: [],
      baseSalary: 1500000,
      dailyIncentive: 15000,
      latePenaltyPerMinute: 500,
      effectiveFrom: "2026-12-15",
    });
    assert.equal(parsed.success, false);
  });

  it("menghitung denda keterlambatan secara akurat tanpa drift floating-point", () => {
    assert.equal(calculateLatePenaltyAmount(15, 500), 7500);
    assert.equal(calculateLatePenaltyAmount(3, 333.33), 999.99);
    assert.throws(() => calculateLatePenaltyAmount(-1, 500));
  });
});

describe("Deduction Validation & Mutation Guard", () => {
  it("menerima potongan lengkap dengan kategori, judul, alasan, dan nominal > 0", () => {
    const parsed = createDeductionSchema.safeParse({
      employeeId: VALID_UUID,
      deductionType: "loan",
      title: "Cicilan Kasbon",
      description: "Pengembalian kasbon operasional bulan Desember 2026",
      amount: 100000,
      deductionDate: "2026-12-15",
      payrollPeriodStart: "2026-12-01",
      payrollPeriodEnd: "2026-12-31",
    });
    assert.equal(parsed.success, true);
  });

  it("menolak potongan bernominal 0 atau negatif", () => {
    const zeroAmount = createDeductionSchema.safeParse({
      employeeId: VALID_UUID,
      deductionType: "other",
      title: "Potongan Lain",
      description: "Alasan potongan jelas dan spesifik",
      amount: 0,
      deductionDate: "2026-12-15",
    });
    assert.equal(zeroAmount.success, false);
  });

  it("menolak potongan tanpa keterangan/alasan yang memadai", () => {
    const emptyDesc = createDeductionSchema.safeParse({
      employeeId: VALID_UUID,
      deductionType: "other",
      title: "Potongan",
      description: "   ",
      amount: 25000,
      deductionDate: "2026-12-15",
    });
    assert.equal(emptyDesc.success, false);
  });

  it("menolak periode payroll yang hanya diisi salah satu atau terbalik", () => {
    const partialPeriod = createDeductionSchema.safeParse({
      employeeId: VALID_UUID,
      deductionType: "absence",
      title: "Potongan Alpa",
      description: "Tidak hadir tanpa keterangan tanggal 10 Desember",
      amount: 50000,
      deductionDate: "2026-12-10",
      payrollPeriodStart: "2026-12-01",
      payrollPeriodEnd: "",
    });
    assert.equal(partialPeriod.success, false);

    const reversedPeriod = createDeductionSchema.safeParse({
      employeeId: VALID_UUID,
      deductionType: "absence",
      title: "Potongan Alpa",
      description: "Tidak hadir tanpa keterangan tanggal 10 Desember",
      amount: 50000,
      deductionDate: "2026-12-10",
      payrollPeriodStart: "2026-12-31",
      payrollPeriodEnd: "2026-12-01",
    });
    assert.equal(reversedPeriod.success, false);
  });

  it("mewajibkan alasan saat void potongan", () => {
    const badVoid = voidDeductionSchema.safeParse({
      id: VALID_UUID,
      voidReason: "ok",
    });
    assert.equal(badVoid.success, false);
  });

  it("melarang modifikasi potongan berstatus applied atau void", () => {
    assert.equal(canModifyDeduction("pending"), true);
    assert.equal(canModifyDeduction("applied"), false);
    assert.equal(canModifyDeduction("void"), false);
  });
});
