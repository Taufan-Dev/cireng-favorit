import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  computeEmployeePayroll,
  enumerateDatesInclusive,
} from "../src/lib/payroll/calculator.ts";

describe("Payroll Calculation Engine (Daily Excel Model & Monthly Mode)", () => {
  const empId = "55555555-5555-4555-8555-555555555555";

  it("menghitung gaji harian + insentif bervariasi + bonus + tambahan - kasbon dengan tepat", () => {
    const result = computeEmployeePayroll({
      employeeId: empId,
      periodStart: "2026-09-12",
      periodEnd: "2026-09-15",
      wageMode: "daily",
      salarySettings: [
        {
          baseSalary: 80000,
          dailyIncentive: 15000,
          latePenaltyPerMinute: 500,
          effectiveFrom: "2026-01-01",
          effectiveUntil: null,
        },
      ],
      attendances: [
        {
          workDate: "2026-09-12",
          sessionName: "Sesi 1",
          status: "present",
          lateMinutes: 0,
          notes: null,
        },
        {
          workDate: "2026-09-13",
          sessionName: "Sesi 2",
          status: "late",
          lateMinutes: 10,
          notes: null,
        },
        {
          workDate: "2026-09-14",
          sessionName: "Sesi 3",
          status: "sick",
          lateMinutes: 0,
          notes: "Demam (surat dokter)",
        },
        {
          workDate: "2026-09-15",
          sessionName: "Sesi 4",
          status: "absent",
          lateMinutes: 0,
          notes: "Tanpa keterangan",
        },
      ],
      dailyEarnings: [
        {
          id: "de-1",
          workDate: "2026-09-12",
          entryType: "daily_incentive",
          title: "Insentif Harian",
          description: null,
          dailyWageOverride: 60000,
          amount: 5000,
        },
        {
          id: "de-2",
          workDate: "2026-09-12",
          entryType: "daily_bonus",
          title: "Bonus Harian",
          description: null,
          dailyWageOverride: null,
          amount: 10000,
        },
        {
          id: "de-3",
          workDate: "2026-09-13",
          entryType: "daily_incentive",
          title: "Insentif Harian",
          description: null,
          dailyWageOverride: null,
          amount: 15013,
        },
        {
          id: "de-4",
          workDate: "2026-09-13",
          entryType: "extra_earning",
          title: "Bantu Packing",
          description: "Tambahan lembur packing",
          dailyWageOverride: null,
          amount: 50000,
        },
      ],
      deductions: [
        {
          id: "ded-1",
          deductionType: "loan",
          title: "Kasbon",
          description: "Potongan kasbon bulan berjalan",
          amount: 150000,
          deductionDate: "2026-09-15",
        },
      ],
    });

    // Hari 12: 60.000 + 5.000 + 10.000 = 75.000
    // Hari 13: 80.000 + 15.013 = 95.013
    // Hari 14 (sakit) & 15 (alpa): 0 (tidak digaji, keterangan tersimpan)
    // Extra: Bantu Packing = 50.000
    // Total Base = 140.000
    // Total Insentif+Bonus+Extra = 5.000 + 10.000 + 15.013 + 50.000 = 80.013
    // Potongan = Denda terlambat (10 * 500 = 5.000) + Kasbon (150.000) = 155.000
    // Net = 140.000 + 80.013 - 155.000 = 65.013
    assert.equal(result.eligibleDays, 2);
    assert.equal(result.totalLateMinutes, 10);
    assert.equal(result.totalBaseSalary, 140000);
    assert.equal(result.totalIncentive, 80013);
    assert.equal(result.totalDeductions, 155000);
    assert.equal(result.netSalary, 65013);

    // Pastikan hari sakit dan alpa bernilai 0 dan menyimpan keterangan
    const sickDay = result.dailyRows.find((r) => r.workDate === "2026-09-14");
    assert.equal(sickDay?.dayTotal, 0);
    assert.equal(sickDay?.notes, "Demam (surat dokter)");

    const absentDay = result.dailyRows.find((r) => r.workDate === "2026-09-15");
    assert.equal(absentDay?.dayTotal, 0);
    assert.equal(absentDay?.notes, "Tanpa keterangan");
  });

  it("mendukung mode gaji pokok bulanan tetap sesuai contoh PRD 6.4", () => {
    const dates = enumerateDatesInclusive("2026-12-01", "2026-12-24");
    const result = computeEmployeePayroll({
      employeeId: empId,
      periodStart: "2026-12-01",
      periodEnd: "2026-12-24",
      wageMode: "monthly",
      salarySettings: [
        {
          baseSalary: 1500000,
          dailyIncentive: 15000,
          latePenaltyPerMinute: 500,
          effectiveFrom: "2026-01-01",
          effectiveUntil: null,
        },
      ],
      attendances: dates.map((d, idx) => ({
        workDate: d,
        sessionName: "Sesi",
        status: idx === 0 ? "late" : "present",
        lateMinutes: idx === 0 ? 15 : 0,
        notes: null,
      })),
      dailyEarnings: [],
      deductions: [
        {
          id: "ded-loan",
          deductionType: "loan",
          title: "Kasbon",
          description: "Pengembalian kasbon bulan berjalan",
          amount: 100000,
          deductionDate: "2026-12-15",
        },
      ],
    });

    // 1.500.000 + (24 * 15.000 = 360.000) - (15 * 500 = 7.500 + 100.000 = 107.500) = 1.752.500
    assert.equal(result.eligibleDays, 24);
    assert.equal(result.totalBaseSalary, 1500000);
    assert.equal(result.totalIncentive, 360000);
    assert.equal(result.totalDeductions, 107500);
    assert.equal(result.netSalary, 1752500);
  });
});
